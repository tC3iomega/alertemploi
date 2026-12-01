/**
 * Emails d'engagement — deux cas :
 *
 * 1. Activation J+2 : utilisateur en essai, inscrit il y a ~48h, sans aucune alerte créée.
 *    L'email J+1h est géré par send-onboarding-reminder ; celui-ci est le deuxième nudge,
 *    plus concret (comment obtenir l'URL depuis chaque job board).
 *
 * 2. Rétention abonné : abonnement payant actif mais aucun lien configuré.
 *    Peut arriver si l'utilisateur a souscrit sans créer d'alerte, ou a tout supprimé.
 *
 * pg_cron : daily-engagement, tous les jours à 12:00 UTC.
 * Anti-spam : health_checks avec source='engagement-{case}' (cooldown 10 j pour activation, 30 j pour rétention).
 * Self-contained (pas d'imports ../_shared).
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';
const WEBAPP_URL = Deno.env.get('WEBAPP_URL') ?? 'https://alertemploi.com';

// ─── helpers ────────────────────────────────────────────────────────────────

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

async function alreadySentRecently(userId: string, source: string, days: number): Promise<boolean> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { count } = await dbGet(
    `health_checks?select=id&verdict=eq.ok&details->>source=eq.${source}&details->>user_id=eq.${userId}&checked_at=gte.${since}&limit=1`,
  );
  return count > 0;
}

async function trackSent(userId: string, source: string, extra: Record<string, unknown> = {}): Promise<void> {
  await dbPost('health_checks', {
    verdict: 'ok',
    details: { source, user_id: userId, ...extra },
  });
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

// ─── cas 1 : activation J+2 ─────────────────────────────────────────────────

function activationEmail(): { subject: string; html: string; text: string } {
  const subject = 'Votre alerte emploi n\'est pas encore créée — voici comment faire';

  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
  </div>

  <p style="font-size:16px;font-weight:600;margin-bottom:12px;">
    Vous n'avez pas encore créé votre première alerte.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    C'est simple : il suffit de copier l'URL de votre recherche d'emploi habituelle
    et de la coller dans alertemploi. On s'occupe du reste.
  </p>

  <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:16px 20px;margin:24px 0;">
    <p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#1E293B;">En 3 étapes :</p>
    <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;">
      <li style="font-size:13px;color:#475569;line-height:1.6;">
        Allez sur <strong>France Travail</strong>, <strong>LinkedIn</strong>, <strong>WTTJ</strong>
        ou un autre site supporté et faites votre recherche habituelle
      </li>
      <li style="font-size:13px;color:#475569;line-height:1.6;">
        Copiez l'URL depuis la barre d'adresse de votre navigateur
      </li>
      <li style="font-size:13px;color:#475569;line-height:1.6;">
        Collez-la sur alertemploi — on surveille cette recherche pour vous 24h/24
      </li>
    </ol>
  </div>

  <a href="${WEBAPP_URL}/links/new"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:16px 0;">
    Créer mon alerte →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Il vous reste encore quelques jours d'essai gratuit — profitez-en.
    Pour toute question, répondez simplement à cet email.
  </p>
  <p style="font-size:12px;color:#94A3B8;">— Quentin, fondateur d'alertemploi</p>
</div>`;

  const text = [
    'Vous n\'avez pas encore créé votre première alerte.',
    '',
    'En 3 étapes :',
    '1. Allez sur France Travail, LinkedIn, WTTJ ou un autre site supporté et faites votre recherche habituelle',
    '2. Copiez l\'URL depuis la barre d\'adresse',
    '3. Collez-la sur alertemploi — on surveille pour vous 24h/24',
    '',
    `Créer mon alerte : ${WEBAPP_URL}/links/new`,
    '',
    '— Quentin, fondateur d\'alertemploi',
  ].join('\n');

  return { subject, html, text };
}

// ─── cas 2 : rétention abonné sans lien ─────────────────────────────────────

function retentionEmail(): { subject: string; html: string; text: string } {
  const subject = 'Votre abonnement alertemploi ne surveille rien';

  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
  </div>

  <p style="font-size:16px;font-weight:600;margin-bottom:12px;">
    Vous êtes abonné, mais aucune alerte n'est configurée.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Votre abonnement est actif, mais alertemploi ne surveille aucune recherche pour vous.
    Pendant ce temps, les nouvelles offres arrivent — et d'autres candidats les voient avant vous.
  </p>

  <div style="background:#FEF3C7;border:1px solid #FDE68A;border-radius:10px;padding:16px 20px;margin:24px 0;">
    <p style="margin:0;font-size:14px;color:#92400E;font-weight:500;">
      ⚠️ Votre abonnement tourne à vide. Créez une alerte pour en profiter.
    </p>
  </div>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Copiez simplement l'URL de votre recherche d'emploi depuis France Travail, LinkedIn ou WTTJ
    et collez-la dans alertemploi. Vous recevrez les nouvelles offres par email dès leur publication.
  </p>

  <a href="${WEBAPP_URL}/links/new"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:16px 0;">
    Créer mon alerte →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Pour toute question, répondez simplement à cet email.
  </p>
  <p style="font-size:12px;color:#94A3B8;">— Quentin, fondateur d'alertemploi</p>
</div>`;

  const text = [
    'Vous êtes abonné, mais aucune alerte n\'est configurée.',
    '',
    'Votre abonnement est actif mais alertemploi ne surveille aucune recherche pour vous.',
    'Pendant ce temps, les nouvelles offres arrivent — et d\'autres candidats les voient avant vous.',
    '',
    `Créez une alerte maintenant : ${WEBAPP_URL}/links/new`,
    '',
    '— Quentin, fondateur d\'alertemploi',
  ].join('\n');

  return { subject, html, text };
}

// ─── handler ─────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const now = new Date().toISOString();
  const sent: unknown[] = [];
  const skipped: unknown[] = [];

  // ── Cas 1 : activation J+2 ──────────────────────────────────────────────
  // Utilisateurs inscrits il y a ~48h (fenêtre ±12h), essai encore actif, 0 liens
  const j2from = new Date(Date.now() - 60 * 60 * 1000 * 60).toISOString(); // 60h ago
  const j2to   = new Date(Date.now() - 60 * 60 * 1000 * 36).toISOString(); // 36h ago

  const { data: trialProfiles } = await dbGet(
    `profiles?select=user_id&created_at=gte.${j2from}&created_at=lte.${j2to}&trial_ends_at=gt.${now}`,
  );

  for (const p of trialProfiles as { user_id: string }[]) {
    const { count: linkCount } = await dbGet(`links?select=id&user_id=eq.${p.user_id}&limit=1`);
    if (linkCount > 0) { skipped.push({ userId: p.user_id.slice(0, 8), case: 'activation', reason: 'has_links' }); continue; }

    if (await alreadySentRecently(p.user_id, 'engagement-activation', 10)) {
      skipped.push({ userId: p.user_id.slice(0, 8), case: 'activation', reason: 'already_sent' });
      continue;
    }

    const email = await getUserEmail(p.user_id);
    if (!email) { skipped.push({ userId: p.user_id.slice(0, 8), case: 'activation', reason: 'no_email' }); continue; }

    try {
      const { subject, html, text } = activationEmail();
      await sendEmail(email, subject, html, text);
      await trackSent(p.user_id, 'engagement-activation');
      sent.push({ userId: p.user_id.slice(0, 8) + '…', case: 'activation' });
    } catch (err) {
      skipped.push({ userId: p.user_id.slice(0, 8), case: 'activation', reason: String(err) });
    }
  }

  // ── Cas 2 : rétention abonné sans lien ──────────────────────────────────
  const { data: subProfiles } = await dbGet(
    `profiles?select=user_id&subscription_ends_at=gt.${now}`,
  );

  for (const p of subProfiles as { user_id: string }[]) {
    const { count: linkCount } = await dbGet(`links?select=id&user_id=eq.${p.user_id}&limit=1`);
    if (linkCount > 0) { skipped.push({ userId: p.user_id.slice(0, 8), case: 'retention', reason: 'has_links' }); continue; }

    if (await alreadySentRecently(p.user_id, 'engagement-retention', 30)) {
      skipped.push({ userId: p.user_id.slice(0, 8), case: 'retention', reason: 'already_sent' });
      continue;
    }

    const email = await getUserEmail(p.user_id);
    if (!email) { skipped.push({ userId: p.user_id.slice(0, 8), case: 'retention', reason: 'no_email' }); continue; }

    try {
      const { subject, html, text } = retentionEmail();
      await sendEmail(email, subject, html, text);
      await trackSent(p.user_id, 'engagement-retention');
      sent.push({ userId: p.user_id.slice(0, 8) + '…', case: 'retention' });
    } catch (err) {
      skipped.push({ userId: p.user_id.slice(0, 8), case: 'retention', reason: String(err) });
    }
  }

  return new Response(JSON.stringify({ sent, skipped, total_sent: sent.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
