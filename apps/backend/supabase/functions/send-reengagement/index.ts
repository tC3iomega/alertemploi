/**
 * Email de réengagement one-shot (déc 2026).
 * Envoie un email d'excuse + prolongation d'essai aux utilisateurs lésés
 * par la panne cron-scan du 17 nov au 1er déc 2026.
 * À supprimer après exécution.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MAILERSEND_KEY = Deno.env.get('MAILERSEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('F2A_WEBHOOK_SECRET') ?? '';

const AFFECTED_USER_IDS = [
  'ae795466-1be3-49b3-94b8-1e2df579017d', // essai entier pendant la panne
  '3fed1f81-823d-477d-a0fa-366e20fa412e', // partiellement pendant la panne
  'bcf235be-8bf1-44c7-85df-f9cd4688cdfa', // 2 jours de panne
  '9e847627-996d-4fe9-a084-c34c525d8f33', // 1 jour de panne
];

async function getUserEmail(userId: string): Promise<string | null> {
  const res = await fetch(
    `${SUPABASE_URL}/auth/v1/admin/users/${userId}`,
    { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } },
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.email ?? null;
}

async function sendEmail(to: string): Promise<void> {
  const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1E293B;">
  <div style="margin-bottom:24px;">
    <span style="font-size:22px;font-weight:700;color:#1E293B;">alert</span><span style="font-size:22px;font-weight:700;color:#2563EB;">emploi</span>
  </div>

  <p style="font-size:16px;font-weight:600;margin-bottom:12px;">
    Nous vous devons des excuses.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Une panne technique a affecté notre système de scan entre le 17 novembre et le 1er décembre.
    Pendant cette période, vos alertes emploi n'ont pas été analysées normalement —
    vous n'avez donc pas reçu les offres auxquelles vous aviez droit pendant votre essai.
  </p>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Nous avons identifié et corrigé le problème. En compensation,
    <strong>nous avons prolongé votre essai gratuit de 7 jours supplémentaires</strong>
    à compter d'aujourd'hui.
  </p>

  <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:16px 20px;margin:24px 0;">
    <p style="margin:0;font-size:14px;color:#1E40AF;font-weight:500;">
      Votre essai est maintenant valide jusqu'au <strong>8 décembre 2026</strong>.
    </p>
  </div>

  <p style="font-size:14px;line-height:1.7;color:#475569;">
    Pour profiter de votre essai, créez votre première alerte en collant l'URL
    de votre recherche d'emploi depuis France Travail, LinkedIn, WTTJ ou un autre site.
    Les nouvelles offres vous seront envoyées par email dès leur publication.
  </p>

  <a href="https://alertemploi.com/links/new"
     style="display:inline-block;background:#2563EB;color:white;font-size:14px;font-weight:600;
            padding:12px 28px;border-radius:9px;text-decoration:none;margin:16px 0;">
    Créer mon alerte →
  </a>

  <p style="font-size:12px;color:#94A3B8;margin-top:32px;line-height:1.6;">
    Toute l'équipe d'alertemploi vous présente ses excuses pour cette interruption de service.
    Si vous avez des questions, répondez simplement à cet email.
  </p>

  <p style="font-size:12px;color:#94A3B8;">
    — Quentin, fondateur d'alertemploi
  </p>
</div>`;

  const res = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: { Authorization: `Bearer ${MAILERSEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: { email: 'contact@alertemploi.com', name: 'Quentin — alertemploi' },
      to: [{ email: to }],
      subject: 'Votre essai alertemploi a été prolongé — nous vous devons des excuses',
      html,
      text: `Nous vous devons des excuses.\n\nUne panne technique a affecté notre système de scan entre le 17 novembre et le 1er décembre. Vos alertes n'ont pas été analysées normalement pendant cette période.\n\nEn compensation, votre essai gratuit a été prolongé de 7 jours supplémentaires (jusqu'au 8 décembre 2026).\n\nPour profiter de votre essai : https://alertemploi.com/links/new\n\n— Quentin, fondateur d'alertemploi`,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`MailerSend error ${res.status}: ${body}`);
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  if (!MAILERSEND_KEY) {
    return new Response(JSON.stringify({ error: 'MAILERSEND_API_KEY not set' }), { status: 500 });
  }

  const results: { userId: string; email: string | null; sent: boolean; error?: string }[] = [];

  for (const userId of AFFECTED_USER_IDS) {
    const email = await getUserEmail(userId);
    if (!email) {
      results.push({ userId, email: null, sent: false, error: 'user not found' });
      continue;
    }
    try {
      await sendEmail(email);
      results.push({ userId, email: email.replace(/(.{2}).*@/, '$1***@'), sent: true });
    } catch (err) {
      results.push({ userId, email: email.replace(/(.{2}).*@/, '$1***@'), sent: false, error: String(err) });
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
