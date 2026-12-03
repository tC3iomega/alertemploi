'use server';

import { createClient } from '@/lib/supabase/server';
import { JobLabel, JobStatus, ListJobsParams, getExceptionMessage } from '@alertemploi/core';
import { AlertemploiSupabaseApi } from '@alertemploi/ui';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Anthropic from '@anthropic-ai/sdk';

// Return URLs (Stripe checkout/portal) must point at the exact host the user is browsing:
// the session cookie is host-only, so sending them back to another domain serving the same
// app (e.g. alertemploi.vercel.app instead of www.alertemploi.com) lands them logged out.
async function getBaseUrl() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (host && /(^|\.)alertemploi\.com$|\.vercel\.app$|^localhost(:\d+)?$/.test(host)) {
    const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3002';
}

export async function login(formData: FormData) {
  try {
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    const api = await buildApi();
    await api.loginWithEmail({ email, password });
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }

  redirect('/jobs/list/new');
}

export async function signOut() {
  try {
    const api = await buildApi();
    await api.logout();
  } catch (error) {
    return { error: getExceptionMessage(error) };
  }

  redirect('/');
}

export async function listSites() {
  try {
    const api = await buildApi();
    return api.listSites();
  } catch (error) {
    throw new Error(`Impossible de récupérer les sites : ${getExceptionMessage(error, true)}`);
  }
}

export async function listLinks() {
  try {
    const api = await buildApi();
    return api.listLinks();
  } catch (error) {
    throw new Error(`Impossible de récupérer les alertes : ${getExceptionMessage(error, true)}`);
  }
}

export async function listJobs(formData: FormData) {
  try {
    const api = await buildApi();
    const params: ListJobsParams = {
      status: formData.get('status') as JobStatus,
      search: formData.get('search') as string,
      labels: (formData.get('labels') as string)?.split(',').map((label) => label.trim()) || [],
      siteIds: (formData.get('siteIds') as string)?.split(',').map((id) => Number(id.trim())) || [],
      linkIds: (formData.get('linkIds') as string)?.split(',').map((id) => Number(id.trim())) || [],
      limit: Number(formData.get('limit') ?? 50),
      after: formData.get('after') as string | undefined,
    };
    return api.listJobs(params);
  } catch (error) {
    throw new Error(`Impossible de récupérer les offres : ${getExceptionMessage(error, true)}`);
  }
}

export async function getJobById(formData: FormData) {
  try {
    const jobId = Number(formData.get('jobId'));
    if (isNaN(jobId)) throw new Error('Identifiant offre invalide');

    const api = await buildApi();
    return api.getJob(jobId);
  } catch (error) {
    throw new Error(`Impossible de récupérer l'offre : ${getExceptionMessage(error, true)}`);
  }
}

export async function updateJobStatus(formData: FormData) {
  try {
    const jobId = Number(formData.get('jobId'));
    const status = formData.get('status') as JobStatus;
    if (isNaN(jobId)) throw new Error('Identifiant offre invalide');

    const api = await buildApi();
    await api.updateJobStatus({ jobId, status });
  } catch (error) {
    throw new Error(`Impossible de mettre à jour le statut : ${getExceptionMessage(error, true)}`);
  }
}

export async function updateJobLabels(formData: FormData) {
  try {
    const jobId = Number(formData.get('jobId'));
    const labels = (formData.get('labels') as string)?.split(',').map((label) => label.trim()) || [];
    if (isNaN(jobId)) throw new Error('Identifiant offre invalide');

    const api = await buildApi();
    await api.updateJobLabels({ jobId, labels: labels as JobLabel[] });
  } catch (error) {
    throw new Error(`Impossible de mettre à jour les labels : ${getExceptionMessage(error, true)}`);
  }
}

export async function createLink(formData: FormData) {
  try {
    const url = formData.get('url') as string;
    const title = formData.get('title') as string;
    if (!url) throw new Error("L'URL est requise");

    const api = await buildApi();
    const { link } = await api.createLink({ title: title || url, url, html: '', webPageRuntimeData: {} as any, force: false });

    // Scan immédiat en background — sans bloquer la réponse à l'utilisateur.
    // Si le scan échoue, le cron de 30 min prend le relais.
    const linkId = link.id;
    after(async () => {
      try {
        const supabase = await createClient();
        const { data, error } = await supabase.functions.invoke('scan-urls', {
          body: { htmls: [{ linkId, content: '', webPageRuntimeData: {}, maxRetries: 0, retryCount: 0 }] },
        });
        if (!error && data?.newJobs?.length > 0) {
          const jobIds = data.newJobs.map((j: any) => j.id);
          await (supabase.from('jobs') as any).update({ status: 'new' }).in('id', jobIds);
        }
      } catch {
        // scan immédiat échoue silencieusement — le cron prend le relais
      }
    });

    return { link };
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}
export async function scanLinks() {
  try {
    const supabase = await createClient();
    const links = await listLinks();
    if (!links.length) return { newJobs: [] };

    const htmls = links.map((link) => ({
      linkId: link.id,
      content: '',
      webPageRuntimeData: {},
      maxRetries: 0,
      retryCount: 0,
    }));

    const { data, error } = await supabase.functions.invoke('scan-urls', {
      body: { htmls },
    });
    if (error) throw error;
    if (data?.newJobs?.length > 0) {
      const jobIds = data.newJobs.map((j: any) => j.id);
      await (supabase.from('jobs') as any).update({ status: 'new' }).in('id', jobIds);
    }
    revalidatePath('/jobs/list/new');
    return data;
  } catch (error) {
    throw new Error(`Échec du scan : ${getExceptionMessage(error, true)}`);
  }
}
export async function createCheckoutSession(formData: FormData) {
  const priceId = formData.get('priceId') as string;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const profile = await (await buildApi()).getProfile();

  // Already subscribed: switch plans on the existing subscription through the portal,
  // never create a second subscription (and a second Stripe customer) next to it.
  const hasActiveSubscription =
    !!profile?.stripe_subscription_id &&
    !!profile.subscription_ends_at &&
    new Date(profile.subscription_ends_at) > new Date();
  if (hasActiveSubscription) {
    const res = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        'customer': profile.stripe_customer_id!,
        'return_url': `${await getBaseUrl()}/dashboard`,
        'flow_data[type]': 'subscription_update',
        'flow_data[subscription_update][subscription]': profile.stripe_subscription_id!,
      }).toString(),
    });
    const session = await res.json();
    if (session.error) throw new Error(session.error.message);
    return { url: session.url };
  }

  const params: Record<string, string> = {
    'mode': 'subscription',
    'client_reference_id': user.id,
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    'payment_method_collection': 'if_required',
    'success_url': `${await getBaseUrl()}/jobs/list/new`,
    'cancel_url': `${await getBaseUrl()}/upgrade`,
  };
  if (profile?.stripe_customer_id) {
    params['customer'] = profile.stripe_customer_id;
  } else {
    params['customer_email'] = user.email!;
  }

  // The free trial starts at signup (profiles.trial_ends_at). Checkout only carries over
  // what's left of it, never a fresh 7 days — and nothing for accounts that already had a
  // subscription. Stripe requires trial_end to be at least 48h away.
  // The remainder is rounded up to whole days: Stripe Checkout displays whole days rounded
  // down, so a signup trial with 6 days 23h left would otherwise read "6 jours" right after
  // signing up for a "7 jours" trial.
  const trialEnd = profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MIN_TRIAL_MS = 48 * 60 * 60 * 1000 + 5 * 60 * 1000;
  const remainingMs = trialEnd ? trialEnd.getTime() - Date.now() : 0;
  if (!profile?.stripe_customer_id && remainingMs > MIN_TRIAL_MS) {
    const roundedTrialEnd = Date.now() + Math.ceil(remainingMs / DAY_MS) * DAY_MS + 60 * 1000;
    params['subscription_data[trial_end]'] = String(Math.floor(roundedTrialEnd / 1000));
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params).toString(),
  });

  const session = await res.json();
  if (session.error) throw new Error(session.error.message);
  return { url: session.url };
}
export async function createTrialCheckoutSession() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const profile = await (await buildApi()).getProfile();

  // Already subscribed — nothing to buy
  const hasActiveSubscription =
    !!profile?.stripe_subscription_id &&
    !!profile.subscription_ends_at &&
    new Date(profile.subscription_ends_at) > new Date();
  if (hasActiveSubscription) redirect('/dashboard');

  const trialPriceId = process.env.STRIPE_TRIAL_PRICE_ID ?? 'price_1UVotWV05CSUPvQvUIYXwcuz';
  if (!trialPriceId) throw new Error('STRIPE_TRIAL_PRICE_ID non configuré');

  const params: Record<string, string> = {
    'mode': 'payment',
    'client_reference_id': user.id,
    'line_items[0][price]': trialPriceId,
    'line_items[0][quantity]': '1',
    'payment_intent_data[metadata][purpose]': 'trial',
    'payment_intent_data[metadata][trial_user_id]': user.id,
    'success_url': `${await getBaseUrl()}/dashboard?trial=started`,
    'cancel_url': `${await getBaseUrl()}/upgrade`,
  };
  if (profile?.stripe_customer_id) {
    params['customer'] = profile.stripe_customer_id;
  } else {
    params['customer_email'] = user.email!;
    params['customer_creation'] = 'always';
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params).toString(),
  });
  const session = await res.json();
  if (session.error) throw new Error(session.error.message);
  return { url: session.url as string };
}

async function buildApi() {
  const supabase = await createClient();
  const api = new AlertemploiSupabaseApi(supabase);
  return api;
}

export async function deleteLink(linkId: number) {
  try {
    const api = await buildApi();
    await api.deleteLink(linkId);
    revalidatePath('/links');
  } catch (error) {
    throw new Error(`Impossible de supprimer l'alerte : ${getExceptionMessage(error, true)}`);
  }
}

export async function getProfile() {
  try {
    const api = await buildApi();
    return await api.getProfile();
  } catch (error) {
    throw new Error(`Impossible de récupérer le profil : ${getExceptionMessage(error, true)}`);
  }
}

export async function createPortalSession() {
  const api = await buildApi();
  const profile = await api.getProfile();
  if (!profile?.stripe_customer_id) {
    throw new Error('Aucun compte Stripe associé à ce profil');
  }

  const res = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      'customer': profile.stripe_customer_id,
      'return_url': `${await getBaseUrl()}/dashboard`,
    }).toString(),
  });
  const session = await res.json();
  if (session.error) throw new Error(session.error.message);
  return { url: session.url };
}

export async function getKeywordFilters(): Promise<string[]> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const { data } = await (supabase as any).from('profiles').select('excluded_keywords').eq('user_id', user.id).maybeSingle();
    return (data as any)?.excluded_keywords ?? [];
  } catch {
    return [];
  }
}

export async function updateKeywordFilters(keywords: string[]): Promise<{ error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Non authentifié' };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const res = await fetch(`${url}/rest/v1/profiles?user_id=eq.${user.id}`, {
      method: 'PATCH',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ excluded_keywords: keywords }),
    });
    if (!res.ok) throw new Error(await res.text());
    revalidatePath('/filters');
    return {};
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function getCompanyBlacklist(): Promise<string[]> {
  try {
    const api = await buildApi();
    const config = await api.getAdvancedMatchingConfig();
    return config?.blacklisted_companies ?? [];
  } catch (error) {
    throw new Error(`Impossible de récupérer la liste noire : ${getExceptionMessage(error, true)}`);
  }
}

export async function submitReview(formData: FormData) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Vous devez être connecté pour laisser un avis.' };

    const rating = Number(formData.get('rating'));
    const name = (formData.get('name') as string)?.trim();
    const body = (formData.get('body') as string)?.trim();
    const jobTitle = (formData.get('jobTitle') as string)?.trim() || null;

    if (!name || !body || !rating || rating < 1 || rating > 5) {
      return { error: 'Données invalides.' };
    }

    const { error } = await (supabase as any)
      .from('reviews')
      .insert({ user_id: user.id, name, rating, body, job_title: jobTitle });

    if (error) throw new Error(error.message);
    return { success: true };
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function updateCompanyBlacklist(companies: string[]) {
  try {
    const cleaned = Array.from(new Set(companies.map((c) => c.trim()).filter(Boolean)));
    const api = await buildApi();
    await api.updateAdvancedMatchingConfig({ blacklisted_companies: cleaned, ai_prompt: '' });
    revalidatePath('/blacklist');
    return { companies: cleaned };
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function getExperienceFilter(): Promise<number | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await (supabase.from('profiles') as any)
      .select('max_experience_years')
      .eq('user_id', user.id)
      .maybeSingle();
    return data?.max_experience_years ?? null;
  } catch {
    return null;
  }
}

export async function updateExperienceFilter(years: number | null): Promise<{ error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Non authentifié' };

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const res = await fetch(`${supabaseUrl}/rest/v1/profiles?user_id=eq.${user.id}`, {
      method: 'PATCH',
      headers: {
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({ max_experience_years: years }),
    });
    if (!res.ok) return { error: `Erreur ${res.status}` };
    return {};
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function getJobNote(jobId: number): Promise<string> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return '';
    const { data } = await (supabase as any)
      .from('notes')
      .select('text')
      .eq('job_id', jobId)
      .eq('user_id', user.id)
      .maybeSingle();
    return (data as any)?.text ?? '';
  } catch {
    return '';
  }
}

export async function getCV(): Promise<string> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return '';
    const { data } = await (supabase.from('profiles') as any)
      .select('cv_text')
      .eq('user_id', user.id)
      .maybeSingle();
    return (data as any)?.cv_text ?? '';
  } catch {
    return '';
  }
}

export async function updateCV(text: string): Promise<{ error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Non authentifié' };

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const res = await fetch(`${supabaseUrl}/rest/v1/profiles?user_id=eq.${user.id}`, {
      method: 'PATCH',
      headers: {
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({ cv_text: text.trim() || null }),
    });
    if (!res.ok) return { error: `Erreur ${res.status}` };
    revalidatePath('/cv');
    return {};
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function matchJobWithCV(
  jobId: number,
): Promise<{ score: number; explanation: string; cached?: boolean } | { error: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Non authentifié' };

    // Vérifier abonnement payant actif
    const { data: profile } = await (supabase.from('profiles') as any)
      .select('plan, subscription_ends_at, cv_text, stripe_subscription_id')
      .eq('user_id', user.id)
      .maybeSingle();
    const p = profile as any;
    const isPaid =
      !!p?.stripe_subscription_id &&
      !!p?.subscription_ends_at &&
      new Date(p.subscription_ends_at) > new Date();
    if (!isPaid) return { error: 'Fonctionnalité réservée aux abonnés.' };

    const cvText = p?.cv_text as string | null;
    if (!cvText || cvText.trim().length < 50) {
      return { error: 'Ajoutez votre CV dans la page /cv avant d\'analyser.' };
    }

    // Cache : si analyse < 7 jours et CV non changé, retourner le résultat existant
    const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
    const { data: existing } = await (supabase as any)
      .from('job_matches')
      .select('score, explanation, analyzed_at')
      .eq('job_id', jobId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (
      existing &&
      Date.now() - new Date((existing as any).analyzed_at).getTime() < CACHE_MS
    ) {
      return { score: (existing as any).score, explanation: (existing as any).explanation, cached: true };
    }

    // Charger la description de l'offre
    const { data: job } = await (supabase.from('jobs') as any)
      .select('title, companyName, description, location, salary, jobType')
      .eq('id', jobId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!job) return { error: 'Offre introuvable.' };
    const j = job as any;
    if (!j.description || j.description.trim().length < 50) {
      return { error: 'Cette offre n\'a pas encore de description — revenez après le prochain scan.' };
    }

    // Appel Claude Haiku
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return { error: 'Clé API Anthropic non configurée.' };

    const anthropic = new Anthropic({ apiKey });

    const prompt = `Tu es un expert RH. Évalue la compatibilité entre ce CV et cette offre d'emploi.

CV du candidat :
${cvText.slice(0, 4000)}

Offre : ${j.title} chez ${j.companyName}${j.location ? ` — ${j.location}` : ''}${j.salary ? ` — ${j.salary}` : ''}
${j.description.slice(0, 3000)}

Donne un score de 0 à 100 et une explication concise (2 phrases max) en français expliquant les points forts et les manques principaux.
Réponds uniquement en JSON valide : {"score": number, "explanation": string}`;

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 200,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (message.content[0] as { type: string; text: string }).text.trim();
    const parsed = JSON.parse(raw.replace(/^```json\n?/, '').replace(/\n?```$/, ''));
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score))));
    const explanation = String(parsed.explanation).slice(0, 500);

    // Upsert dans job_matches
    await (supabase as any).from('job_matches').upsert(
      { job_id: jobId, user_id: user.id, score, explanation, analyzed_at: new Date().toISOString() },
      { onConflict: 'user_id,job_id' },
    );

    return { score, explanation };
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function upsertJobNote(jobId: number, text: string): Promise<{ error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Non authentifié' };

    const trimmed = text.trim();
    if (!trimmed) {
      await (supabase as any).from('notes').delete().eq('job_id', jobId).eq('user_id', user.id);
      return {};
    }

    const { data: existing } = await (supabase as any)
      .from('notes')
      .select('id')
      .eq('job_id', jobId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      const { error } = await (supabase as any)
        .from('notes')
        .update({ text: trimmed })
        .eq('id', (existing as any).id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await (supabase as any)
        .from('notes')
        .insert({ job_id: jobId, user_id: user.id, text: trimmed });
      if (error) throw new Error(error.message);
    }
    return {};
  } catch (error) {
    return { error: getExceptionMessage(error, true) };
  }
}

export async function getScanStats(): Promise<{ newCount: number; thisWeek: number; filtered: number }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { newCount: 0, thisWeek: 0, filtered: 0 };

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [newResult, weekResult, filteredResult] = await Promise.all([
      (supabase.from('jobs') as any)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'new'),
      (supabase.from('jobs') as any)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', weekAgo),
      (supabase.from('jobs') as any)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'excluded_by_advanced_matching'),
    ]);

    return {
      newCount: newResult.count ?? 0,
      thisWeek: weekResult.count ?? 0,
      filtered: filteredResult.count ?? 0,
    };
  } catch {
    return { newCount: 0, thisWeek: 0, filtered: 0 };
  }
}
