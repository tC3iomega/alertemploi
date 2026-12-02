/**
 * Nudge mid-trial — J+3 après l'inscription.
 *
 * Envoyé aux utilisateurs en essai inscrit il y a ~3 jours (72h ± 4h),
 * qui ont au moins une alerte ET au moins une offre détectée.
 * L'email montre le nombre d'offres trouvées et pousse à s'abonner avant la fin de l'essai.
 *
 * pg_cron : daily-midtrial-nudge, tous les jours à 10:00 UTC.
 * Anti-spam : cooldown 5 jours via health_checks (source='midtrial-nudge').
 * Self-contained.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';
const WEBAPP_URL = Deno.env.get('WEBAPP_URL') ?? 'https://alertemploi.com';

async function dbGet(path: string): Promise<{ data: unknown[]; count: number }> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, Prefer: 'count=exact' },
  });
  if (!res.ok) throw new Error(`db GET ${path}: ${res.status}`);
  const data = (await res.json()) as unknown[];
  const count = parseInt((res.headers.get('content-range') ?? '').split('/')[1] ?? '0', 10) || 0;
  return { data, count };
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

async function getUserEmail(userId: string): Promise<string | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
  if (!res.ok) return null;
  return ((await res.json()) as { email?: string }).email ?? null;
}

function buildEmail(jobCount: number, daysLeft: number): { subject: string; html: string; text: string } {
  const subject = `${jobCount} offre${jobCount > 1 ? 's' : ''} déjà détectée${jobCount > 1 ? 's' : ''} — il vous reste ${daysLeft} jours d'essai`;

  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
  </div>

  <p style="font-size:16px;font-weight:600;margin-bottom:12px;">
    Votre essai avance bien.
  </p>

  <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:20px 24px;margin-bottom:24px;">
    <p style="margin:0;font-size:32px;font-weight:700;color:#1E40AF;">${jobCount}</p>
    <p style="margin:4px 0 0;font-size:14px;color:#3B82F6;">offre${jobCount > 1 ? 's' : ''} trouvée${jobCount > 1 ? 's' : ''} depuis le début de votre essai</p>
  </div>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Il vous reste <strong>${daysLeft} jours</strong> sur votre essai gratuit.
    Passé ce délai, les scans s'arrêtent et vous ne recevrez plus d'alertes.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Pour continuer à recevoir les nouvelles offres avant tout le monde,
    abonnez-vous maintenant. <strong>À partir de 3,49&nbsp;€/mois.</strong>
  </p>

  <a href="${WEBAPP_URL}/upgrade"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:16px 0;">
    Continuer avec alertemploi →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Pour toute question, répondez simplement à cet email.
  </p>
  <p style="font-size:12px;color:#94A3B8;">— Quentin, fondateur d'alertemploi</p>
</div>`;

  const text = [
    `Votre essai avance bien — ${jobCount} offre${jobCount > 1 ? 's' : ''} trouvée${jobCount > 1 ? 's' : ''} depuis le début.`,
    '',
    `Il vous reste ${daysLeft} jours. Après, les scans s'arrêtent.`,
    '',
    `Continuez avec alertemploi à partir de 3,49 €/mois : ${WEBAPP_URL}/upgrade`,
    '',
    "— Quentin, fondateur d'alertemploi",
  ].join('\n');

  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const now = new Date();
  const nowIso = now.toISOString();

  // Fenêtre J+3 : inscrits il y a entre 68h et 76h
  const from = new Date(now.getTime() - 76 * 60 * 60 * 1000).toISOString();
  const to = new Date(now.getTime() - 68 * 60 * 60 * 1000).toISOString();
  const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();

  const { data: profiles } = await dbGet(
    `profiles?select=user_id,trial_ends_at&created_at=gte.${from}&created_at=lte.${to}&trial_ends_at=gt.${nowIso}`,
  );

  const sent: unknown[] = [];
  const skipped: unknown[] = [];

  for (const p of profiles as { user_id: string; trial_ends_at: string }[]) {
    const userId = p.user_id;

    // A-t-il créé au moins une alerte ?
    const { count: linkCount } = await dbGet(`links?select=id&user_id=eq.${userId}&limit=1`);
    if (linkCount === 0) { skipped.push({ userId: userId.slice(0, 8), reason: 'no_links' }); continue; }

    // A-t-il reçu ce nudge récemment ?
    const { count: alreadySent } = await dbGet(
      `health_checks?select=id&verdict=eq.ok&details->>source=eq.midtrial-nudge&details->>user_id=eq.${userId}&checked_at=gte.${fiveDaysAgo}&limit=1`,
    );
    if (alreadySent > 0) { skipped.push({ userId: userId.slice(0, 8), reason: 'already_sent' }); continue; }

    // Nombre d'offres trouvées jusqu'ici
    const { count: jobCount } = await dbGet(`jobs?select=id&user_id=eq.${userId}`);
    if (jobCount === 0) { skipped.push({ userId: userId.slice(0, 8), reason: 'no_jobs' }); continue; }

    // Jours restants d'essai
    const msLeft = new Date(p.trial_ends_at).getTime() - now.getTime();
    const daysLeft = Math.max(1, Math.round(msLeft / (24 * 60 * 60 * 1000)));

    const email = await getUserEmail(userId);
    if (!email) { skipped.push({ userId: userId.slice(0, 8), reason: 'no_email' }); continue; }

    try {
      const { subject, html, text } = buildEmail(jobCount, daysLeft);
      const res = await fetch('https://api.mailersend.com/v1/email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${MAILERSEND_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: { email: 'contact@alertemploi.com', name: 'Quentin — alertemploi' },
          to: [{ email }],
          subject,
          html,
          text,
        }),
      });
      if (!res.ok) throw new Error(`MailerSend ${res.status}: ${await res.text()}`);

      await dbPost('health_checks', {
        verdict: 'ok',
        details: { source: 'midtrial-nudge', user_id: userId, job_count: jobCount, days_left: daysLeft },
      });
      sent.push({ userId: userId.slice(0, 8) + '…', job_count: jobCount, days_left: daysLeft });
    } catch (err) {
      skipped.push({ userId: userId.slice(0, 8), reason: String(err) });
    }
  }

  return new Response(JSON.stringify({ sent, skipped, total_sent: sent.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
