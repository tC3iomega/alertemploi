/**
 * Re-engagement des essais expirés non convertis.
 *
 * Tourne quotidiennement (pg_cron, 11:00 UTC).
 * Cible les utilisateurs dont l'essai a expiré J+1 ou J+7 sans souscrire,
 * et qui ont créé au moins une alerte (activés).
 *
 * Email personnalisé avec le nombre d'offres trouvées pendant l'essai.
 * Anti-spam : on ne renvoie pas si un email a déjà été envoyé dans les 10 jours.
 *
 * Self-contained (pas d'imports ../_shared).
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';
const WEBAPP_URL = Deno.env.get('WEBAPP_URL') ?? 'https://alertemploi.com';

function targetWindow(daysAgo: number): { from: string; to: string } {
  const target = Date.now() - daysAgo * 24 * 60 * 60 * 1000;
  return {
    from: new Date(target - 2 * 60 * 60 * 1000).toISOString(),
    to: new Date(target + 2 * 60 * 60 * 1000).toISOString(),
  };
}

async function dbGet(path: string): Promise<{ data: unknown[]; count: number }> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      Prefer: 'count=exact',
    },
  });
  if (!res.ok) throw new Error(`db GET ${path}: ${res.status}`);
  const data = await res.json() as unknown[];
  const range = res.headers.get('content-range') ?? '';
  const count = parseInt(range.split('/')[1] ?? '0', 10) || 0;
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
  const data = await res.json() as { email?: string };
  return data.email ?? null;
}

function buildEmail(jobCount: number, trialEndedDaysAgo: number): { subject: string; html: string; text: string } {
  const jobLine = jobCount > 0
    ? `alertemploi a trouvé <strong>${jobCount} offre${jobCount > 1 ? 's' : ''}</strong> correspondant à vos alertes pendant votre essai.`
    : `Vos alertes sont prêtes à tourner dès votre retour.`;

  const jobLineTxt = jobCount > 0
    ? `alertemploi a trouvé ${jobCount} offre${jobCount > 1 ? 's' : ''} correspondant à vos alertes pendant votre essai.`
    : `Vos alertes sont prêtes à tourner dès votre retour.`;

  const daysAgoStr = trialEndedDaysAgo === 1 ? 'hier' : `il y a ${trialEndedDaysAgo} jours`;

  const subject = jobCount > 0
    ? `${jobCount} offre${jobCount > 1 ? 's' : ''} trouvée${jobCount > 1 ? 's' : ''} pendant votre essai — continuez avec alertemploi`
    : `Votre essai alertemploi est terminé — revenez nous rejoindre`;

  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
  </div>

  <p style="font-size:16px;font-weight:600;margin-bottom:12px;">
    Votre essai s'est terminé ${daysAgoStr}.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    ${jobLine}
    ${jobCount > 0 ? 'Pour continuer à recevoir les nouvelles offres avant tout le monde, abonnez-vous maintenant.' : 'Abonnez-vous pour commencer à recevoir des offres avant tout le monde.'}
  </p>

  ${jobCount > 0 ? `
  <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:16px 20px;margin:24px 0;">
    <p style="margin:0;font-size:14px;color:#1E40AF;font-weight:500;">
      🎯 <strong>${jobCount} offre${jobCount > 1 ? 's' : ''}</strong> trouvée${jobCount > 1 ? 's' : ''} pendant votre essai — ne ratez plus rien.
    </p>
  </div>` : ''}

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    À partir de <strong>4,99&nbsp;€/mois</strong>, alertemploi surveille vos recherches en continu
    et vous prévient par email dès qu'une nouvelle offre correspond à vos critères —
    avant que les autres candidats ne la voient.
  </p>

  <a href="${WEBAPP_URL}/upgrade"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:16px 0;">
    S'abonner →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Vous recevez cet email car vous avez essayé alertemploi.
    Pour ne plus recevoir nos emails, répondez simplement à ce message.
  </p>
  <p style="font-size:12px;color:#94A3B8;">
    — Quentin, fondateur d'alertemploi
  </p>
</div>`;

  const text = [
    `Votre essai s'est terminé ${daysAgoStr}.`,
    '',
    jobLineTxt,
    jobCount > 0 ? 'Pour continuer à recevoir les nouvelles offres avant tout le monde, abonnez-vous.' : '',
    '',
    `À partir de 4,99 €/mois : ${WEBAPP_URL}/upgrade`,
    '',
    '— Quentin, fondateur d\'alertemploi',
  ].filter((l) => l !== undefined).join('\n');

  return { subject, html, text };
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<void> {
  const res = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MAILERSEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: { email: 'contact@alertemploi.com', name: 'Quentin — alertemploi' },
      to: [{ email: to }],
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`MailerSend ${res.status}: ${body}`);
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const now = new Date().toISOString();
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const sent: unknown[] = [];
  const skipped: unknown[] = [];

  for (const { days, label } of [{ days: 1, label: 'j+1' }, { days: 7, label: 'j+7' }]) {
    const { from, to } = targetWindow(days);

    // Utilisateurs dont l'essai a expiré dans cette fenêtre, sans abonnement actif
    const { data: profiles } = await dbGet(
      `profiles?select=user_id,trial_ends_at&trial_ends_at=gte.${from}&trial_ends_at=lte.${to}&or=(subscription_ends_at.is.null,subscription_ends_at.lt.${now})`,
    );

    for (const profile of profiles as { user_id: string; trial_ends_at: string }[]) {
      const userId = profile.user_id;

      // A-t-il créé au moins une alerte ?
      const { count: linkCount } = await dbGet(`links?select=id&user_id=eq.${userId}&limit=1`);
      if (linkCount === 0) {
        skipped.push({ userId, reason: 'no_links', label });
        continue;
      }

      // Email déjà envoyé dans les 10 derniers jours ?
      const { count: alreadySent } = await dbGet(
        `health_checks?select=id&verdict=eq.ok&details->>source=eq.trial-reengagement&details->>user_id=eq.${userId}&checked_at=gte.${tenDaysAgo}&limit=1`,
      );
      if (alreadySent > 0) {
        skipped.push({ userId, reason: 'already_sent', label });
        continue;
      }

      // Nombre d'offres trouvées pendant l'essai
      const { count: jobCount } = await dbGet(`jobs?select=id&user_id=eq.${userId}`);

      // Email de l'utilisateur
      const email = await getUserEmail(userId);
      if (!email) {
        skipped.push({ userId, reason: 'no_email', label });
        continue;
      }

      try {
        const { subject, html, text } = buildEmail(jobCount, days);
        await sendEmail(email, subject, html, text);

        // Tracer l'envoi pour l'anti-spam
        await dbPost('health_checks', {
          verdict: 'ok',
          details: { source: 'trial-reengagement', user_id: userId, label, job_count: jobCount },
        });

        sent.push({ userId: userId.slice(0, 8) + '…', label, job_count: jobCount });
      } catch (err) {
        skipped.push({ userId, reason: String(err), label });
      }
    }
  }

  return new Response(JSON.stringify({ sent, skipped, total_sent: sent.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
