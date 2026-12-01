/**
 * Résumé hebdomadaire — tous les lundis à 08:00 UTC.
 *
 * Envoie à chaque utilisateur actif (essai ou abonnement) un récapitulatif
 * des nouvelles offres trouvées dans les 7 derniers jours pour ses alertes.
 * Silencieux si aucune offre nouvelle (pas d'email inutile).
 *
 * Anti-spam : cooldown 6 jours via health_checks.
 * Self-contained (pas d'imports ../_shared).
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';
const WEBAPP_URL = Deno.env.get('WEBAPP_URL') ?? 'https://alertemploi.com';

type Job = { title: string; companyName: string; url: string };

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

async function alreadySentRecently(userId: string, days: number): Promise<boolean> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { count } = await dbGet(
    `health_checks?select=id&verdict=eq.ok&details->>source=eq.weekly-summary&details->>user_id=eq.${userId}&checked_at=gte.${since}&limit=1`,
  );
  return count > 0;
}

function buildEmail(jobCount: number, preview: Job[]): { subject: string; html: string; text: string } {
  const subject = `${jobCount} nouvelle${jobCount > 1 ? 's' : ''} offre${jobCount > 1 ? 's' : ''} cette semaine sur alertemploi`;

  const previewRows = preview.map((job) => {
    const company = job.companyName ? ` · ${job.companyName}` : '';
    return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #F1F5F9;">
        <a href="${job.url}" style="font-size:14px;font-weight:600;color:#2563EB;text-decoration:none;">${job.title ?? 'Offre sans titre'}</a>
        <span style="font-size:12px;color:#94A3B8;">${company}</span>
      </td>
    </tr>`;
  }).join('');

  const moreText = jobCount > preview.length
    ? `<p style="font-size:13px;color:#64748B;margin:16px 0 0;">… et <strong>${jobCount - preview.length} autre${jobCount - preview.length > 1 ? 's' : ''}</strong> offre${jobCount - preview.length > 1 ? 's' : ''} disponible${jobCount - preview.length > 1 ? 's' : ''} sur votre tableau de bord.</p>`
    : '';

  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
    <span style="font-size:12px;color:#94A3B8;margin-left:8px;">résumé de la semaine</span>
  </div>

  <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:20px 24px;margin-bottom:24px;">
    <p style="margin:0;font-size:28px;font-weight:700;color:#1E40AF;">${jobCount}</p>
    <p style="margin:4px 0 0;font-size:14px;color:#3B82F6;">nouvelle${jobCount > 1 ? 's' : ''} offre${jobCount > 1 ? 's' : ''} trouvée${jobCount > 1 ? 's' : ''} cette semaine</p>
  </div>

  ${preview.length > 0 ? `
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    ${previewRows}
  </table>` : ''}

  ${moreText}

  <a href="${WEBAPP_URL}/jobs/list/new"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:20px 0;">
    Voir toutes mes offres →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Vous recevez ce résumé chaque lundi. Pour modifier vos alertes :
    <a href="${WEBAPP_URL}/links" style="color:#2563EB;">gérer mes alertes</a>.
  </p>
  <p style="font-size:12px;color:#94A3B8;">— Quentin, fondateur d'alertemploi</p>
</div>`;

  const previewTxt = preview.map((j) =>
    `• ${j.title ?? 'Offre sans titre'}${j.companyName ? ` (${j.companyName})` : ''}`
  ).join('\n');

  const moreTxt = jobCount > preview.length
    ? `\n… et ${jobCount - preview.length} autre${jobCount - preview.length > 1 ? 's' : ''} offre${jobCount - preview.length > 1 ? 's' : ''} sur votre tableau de bord.`
    : '';

  const text = [
    `${jobCount} nouvelle${jobCount > 1 ? 's' : ''} offre${jobCount > 1 ? 's' : ''} trouvée${jobCount > 1 ? 's' : ''} cette semaine :`,
    '',
    previewTxt,
    moreTxt,
    '',
    `Voir toutes mes offres : ${WEBAPP_URL}/jobs/list/new`,
    '',
    '— Quentin, fondateur d\'alertemploi',
  ].join('\n');

  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const now = new Date().toISOString();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const sent: unknown[] = [];
  const skipped: unknown[] = [];

  // Utilisateurs actifs (essai ou abonnement en cours)
  const { data: activeProfiles } = await dbGet(
    `profiles?select=user_id&or=(trial_ends_at.gt.${now},subscription_ends_at.gt.${now})`,
  );

  for (const p of activeProfiles as { user_id: string }[]) {
    const userId = p.user_id;

    // A-t-il des liens ?
    const { count: linkCount } = await dbGet(`links?select=id&user_id=eq.${userId}&limit=1`);
    if (linkCount === 0) { skipped.push({ case: 'weekly', reason: 'no_links' }); continue; }

    // A-t-il reçu le résumé cette semaine ?
    if (await alreadySentRecently(userId, 6)) {
      skipped.push({ case: 'weekly', reason: 'already_sent' }); continue;
    }

    // Nouvelles offres dans les 7 derniers jours
    const { count: jobCount } = await dbGet(
      `jobs?select=id&user_id=eq.${userId}&created_at=gte.${weekAgo}`,
    );

    // Silencieux si aucune offre nouvelle
    if (jobCount === 0) { skipped.push({ case: 'weekly', reason: 'no_new_jobs' }); continue; }

    // Aperçu des 5 dernières offres
    const { data: previewJobs } = await dbGet(
      `jobs?select=title,companyName,url&user_id=eq.${userId}&created_at=gte.${weekAgo}&status=eq.new&order=created_at.desc&limit=5`,
    );

    const email = await getUserEmail(userId);
    if (!email) { skipped.push({ case: 'weekly', reason: 'no_email' }); continue; }

    try {
      const { subject, html, text } = buildEmail(jobCount, previewJobs as Job[]);
      const res = await fetch('https://api.mailersend.com/v1/email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${MAILERSEND_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: { email: 'contact@alertemploi.com', name: 'alertemploi' },
          to: [{ email }],
          subject,
          html,
          text,
        }),
      });

      if (!res.ok) throw new Error(`MailerSend ${res.status}: ${await res.text()}`);

      await dbPost('health_checks', {
        verdict: 'ok',
        details: { source: 'weekly-summary', user_id: userId, job_count: jobCount },
      });

      sent.push({ userId: userId.slice(0, 8) + '…', job_count: jobCount });
    } catch (err) {
      skipped.push({ case: 'weekly', reason: String(err) });
    }
  }

  return new Response(JSON.stringify({ sent, skipped, total_sent: sent.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
