/**
 * Watchdog — vérifie toutes les heures que cron-scan tourne.
 *
 * Logique : si des liens actifs existent et qu'aucune offre n'a été insérée
 * depuis 90 min, c'est que le scan est en panne → email d'alerte immédiat.
 * Si tout va bien → silencieux (pas d'email).
 *
 * Anti-spam : on ne renvoie pas d'alerte si une alerte watchdog a déjà été
 * envoyée dans les 2 dernières heures (évite le flood en cas de panne longue).
 *
 * Self-contained (pas d'imports ../_shared) pour pouvoir être déployé seul.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';
const REPORT_TO = 'brugeillequentin@gmail.com';

const ALERT_THRESHOLD_MS = 4 * 60 * 60 * 1000;  // 4h sans job → alerte
const ALERT_COOLDOWN_MS  = 3 * 60 * 60 * 1000;  // 3h entre deux alertes

async function dbGet(path: string): Promise<unknown[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      Prefer: 'count=exact',
    },
  });
  if (!res.ok) throw new Error(`db GET ${path}: ${res.status} ${await res.text()}`);
  return await res.json();
}

async function dbPost(path: string, body: unknown): Promise<void> {
  await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(body),
  });
}

async function sendAlert(subject: string, text: string): Promise<void> {
  if (!MAILERSEND_KEY) return;
  await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MAILERSEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: { email: 'contact@alertemploi.com', name: 'Alertemploi Watchdog' },
      to: [{ email: REPORT_TO }],
      subject,
      text,
      html: `<pre style="font-family:monospace;font-size:13px;white-space:pre-wrap;">${text.replace(/</g, '&lt;')}</pre>`,
    }),
  });
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const now = new Date();
  const thresholdISO = new Date(now.getTime() - ALERT_THRESHOLD_MS).toISOString();
  const cooldownISO  = new Date(now.getTime() - ALERT_COOLDOWN_MS).toISOString();

  try {
    // 1. Y a-t-il des utilisateurs actifs avec des liens ?
    const activeProfiles = (await dbGet(
      `profiles?select=user_id&or=(trial_ends_at.gt.${now.toISOString()},subscription_ends_at.gt.${now.toISOString()})`,
    )) as { user_id: string }[];

    if (activeProfiles.length === 0) {
      return new Response(JSON.stringify({ status: 'skip', reason: 'no_active_users' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const activeIds = activeProfiles.map((p) => p.user_id);
    const links = (await dbGet('links?select=user_id')) as { user_id: string }[];
    const activeLinks = links.filter((l) => activeIds.includes(l.user_id));

    if (activeLinks.length === 0) {
      return new Response(JSON.stringify({ status: 'skip', reason: 'no_active_links' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Y a-t-il eu des jobs insérés dans les 90 dernières minutes ?
    const recentJobs = (await dbGet(
      `jobs?select=id&created_at=gte.${thresholdISO}&user_id=in.(${activeIds.join(',')})&limit=1`,
    )) as unknown[];

    if (recentJobs.length > 0) {
      // Tout va bien — silencieux
      await dbPost('health_checks', { verdict: 'ok', details: { source: 'watchdog', active_links: activeLinks.length, checked_at: now.toISOString() } });
      return new Response(JSON.stringify({ status: 'ok', active_links: activeLinks.length }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 3. Aucun job récent → panne détectée. Anti-spam : alerte déjà envoyée récemment ?
    const recentAlerts = (await dbGet(
      `health_checks?select=id&verdict=eq.alert&details->>source=eq.watchdog&checked_at=gte.${cooldownISO}&limit=1`,
    )) as unknown[];

    // Quelle est la dernière offre connue ?
    const lastJobRows = (await dbGet(
      `jobs?select=created_at&user_id=in.(${activeIds.join(',')})&order=created_at.desc&limit=1`,
    )) as { created_at: string }[];
    const lastJobAt = lastJobRows[0]?.created_at ? new Date(lastJobRows[0].created_at) : null;
    const hoursSinceLast = lastJobAt ? Math.round((now.getTime() - lastJobAt.getTime()) / 3600000) : null;
    const lastJobStr = lastJobAt ? `dernière offre il y a ${hoursSinceLast}h (${lastJobAt.toISOString()})` : 'aucune offre connue en base';

    // Liens avec erreurs persistantes (scrape_failure_count > 10)
    const failingLinks = (await dbGet(
      `links?select=url,scrape_failure_count&scrape_failure_count=gt.10&user_id=in.(${activeIds.join(',')})`,
    )) as { url: string; scrape_failure_count: number }[];
    const failingCount = failingLinks.length;
    const failingStr = failingCount > 0
      ? `${failingCount} lien(s) en erreur persistante (scrape_failure_count > 10)`
      : 'aucun lien en erreur persistante';
    const diagStr = failingCount >= Math.ceil(activeLinks.length / 2)
      ? '⚠️  PROBABLE PANNE : majorité des liens en erreur'
      : 'ℹ️  Creux naturel probable (peu de liens en erreur — peut-être juste pas de nouvelles offres)';

    await dbPost('health_checks', {
      verdict: 'alert',
      details: {
        source: 'watchdog',
        active_links: activeLinks.length,
        failing_links: failingCount,
        last_job: lastJobAt?.toISOString() ?? null,
        hours_since_last: hoursSinceLast,
        checked_at: now.toISOString(),
      },
    });

    if (recentAlerts.length > 0) {
      // Déjà alerté < 3h, ne pas spam
      return new Response(JSON.stringify({ status: 'alert_suppressed', last_job: lastJobStr }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 4. Envoyer l'alerte email
    const subject = '[alertemploi] 🚨 Scan — aucune offre depuis 4h';
    const text = [
      `ALERTE WATCHDOG — ${now.toUTCString()}`,
      '',
      `Aucune offre insérée depuis plus de 4 heures.`,
      `${activeLinks.length} alerte(s) active(s) concernée(s).`,
      `${lastJobStr}`,
      `${failingStr}`,
      '',
      diagStr,
      '',
      'Vérifier si nécessaire :',
      '  • Les logs de cron-scan dans Supabase (fonction cron-scan)',
      '  • pg_cron job "auto-scan-jobs" (cron.job_run_details)',
      '  • net._http_response pour les timeouts pg_net',
      '  • Le worker JobSpy sur Fly.io (alertemploi-jobspy.fly.dev)',
    ].join('\n');

    await sendAlert(subject, text);

    return new Response(JSON.stringify({ status: 'alert_sent', active_links: activeLinks.length, last_job: lastJobStr }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    // Alerter aussi en cas d'erreur interne du watchdog lui-même
    await sendAlert('[alertemploi] 🚨 Watchdog en erreur', `Erreur watchdog : ${msg}`).catch(() => {});
    return new Response(JSON.stringify({ status: 'error', error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
