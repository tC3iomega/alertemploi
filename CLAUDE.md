# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

French job alert SaaS that aggregates listings from multiple job boards and notifies users before other candidates. Value prop: **"TROUVEZ EN PREMIER."**

Forked from `beastx-ro/first2apply`, fully rebranded. Solo founder project.

**Repo:** `tC3iomega/alertemploi` (GitHub auth via PAT in remote URL)

---

## Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js monorepo (pnpm), deployed on Vercel (Hobby) |
| Backend | Supabase project "Jobwatch" — Frankfurt, ID: `pvhtnwuzrkmnpxnfvwyv` |
| Scraping worker | Fly.io (`alertemploi-jobspy.fly.dev`) — Python FastAPI + JobSpy |
| JS-heavy scraping | Browserless |
| Domain | alertemploi.com (OVH) |
| Email | MailerSend (3 templates max on free plan) |
| Payments | Stripe |

---

## Monorepo Structure

Nx + pnpm workspaces (`apps/*`, `libraries/*`). Only `apps/webapp`, `apps/backend`, and `apps/nodeBackend` are actively used — `desktopProbe`, `landingPage`, `blog`, `invoiceDownloader` mentioned in README.md are from the upstream `first2apply` fork and are not part of this deployment.

- `apps/webapp` — Next.js 16 (App Router) web app, deployed on Vercel. Depends on `@alertemploi/core` and `@alertemploi/ui` (workspace packages).
- `apps/backend` — Supabase project: migrations + Edge Functions (Deno). No local `src`, everything lives under `supabase/`.
- `apps/nodeBackend` — minimal standalone Node service (`src/index.ts`), separate from Supabase Edge Functions.
- `libraries/core` — shared types/SDK/errors (`src/types.ts`, `src/sdk.ts`, `src/error.ts`), consumed by both webapp and backend. Has a Deno-specific entrypoint (`index.deno.ts`) since Edge Functions run on Deno, not Node.
- `libraries/ui` — shared React components/hooks used by the webapp.

### Supabase Edge Functions (`apps/backend/supabase/functions/`)
- `cron-scan` — runs every 30 min, triggers scraping across job boards. Répond HTTP 202 immédiatement via `EdgeRuntime.waitUntil()` pour contourner le timeout 5 s de pg_net (fix 2026-12-01 après panne silencieuse de 14 jours)
- `scan-urls` — scans a user's saved search links for new jobs; also gates access based on trial/subscription status
- `scan-job-description` — parses a single job posting's description (not called by the webapp today)
- `create-link` — creates a new saved search
- `handle-stripe-webhook` — Stripe billing events (see Stripe section below)
- `send-welcome-email` / `send-trial-reminder` — MailerSend-triggered emails
- `post-scan-hook` — runs after a scan completes
- `health-check` — daily 05:00 UTC, vérifie que les scans et emails tournent ; alerte si aucune offre en 4h avec des alertes actives
- `watchdog` — toutes les heures (:10), alerte si aucune offre depuis 4h (anti-spam : cooldown 3h) ; diagnostic "creux naturel vs vraie panne" via scrape_failure_count
- `send-trial-reengagement` — daily 11:00 UTC, re-engagement des essais expirés non convertis (J+1 et J+7 après expiry) ; anti-spam 10 j
- `send-engagement` — daily 12:00 UTC, deux cas : activation J+2 (essai sans lien, anti-spam 10 j) + rétention abonné sans lien (anti-spam 30 j)
- `send-midtrial-nudge` — daily 10:00 UTC, J+3 après inscription (68-76h) : montre le nb d'offres trouvées + jours restants + CTA /upgrade ; condition : ≥ 1 lien + ≥ 1 offre ; anti-spam 5 j
- `send-weekly-summary` — tous les lundis 08:00 UTC, résumé hebdo des nouvelles offres ; silencieux si 0 offre ; anti-spam 6 j
- `send-onboarding-reminder` — toutes les 30 min (:15 et :45), H+1 après inscription : "Créez votre première alerte" envoyé aux nouveaux inscrits sans lien ; fenêtre 60-90 min après création du profil
- `send-review-request` — daily 10:00 UTC, J+3 après fin d'essai : demande d'avis ("Votre avis sur Alertemploi") avec lien vers `/avis#formulaire`
- `_shared/` — code shared across functions (must be self-contained per Edge Functions constraint below): `parsers/` (one file per job board), `jobListParser.ts` (dispatches to the right parser per `JobSite`/`SiteProvider`), `emails/`, `subscription.ts` (trial/plan gating), `fetchLinkContent.ts` (JobSpy/Browserless fetch shared by `scan-urls` and `cron-scan`), `advancedMatching.ts` (Pro company blacklist), `urlSafety.ts` (SSRF guard)

### Web app (`apps/webapp/src/app/`)
App Router structure: `dashboard/` (main authenticated view), `jobs/[jobId]/` (job detail), `links/` (saved searches), `auth/` (login/register/reset via Supabase Auth), `menu/` (mobile slide-in modal, see `components/MenuDrawer.tsx`), `upgrade/` (plan selection / Stripe checkout), `blacklist/` (Pro company blacklist), `avis/` (page d'avis / formulaire feedback, lien dans les emails send-review-request), `legal/`, `privacy/`, `cgv/`.

---

## Common Commands

Run from repo root unless noted. Nx caching is disabled (`cacheableOperations: []` in `nx.json`), so every run re-executes.

```bash
pnpm install                        # install all workspace deps

pnpm dev                            # nx run-many -t dev — starts every app's dev server
pnpm nx dev webapp                  # just the webapp (Next.js, port 3002)

pnpm build                          # nx run-many -t build
pnpm nx build webapp                # single project

pnpm typecheck                      # nx run-many -t typecheck (tsc --noEmit / deno check)
pnpm test                           # nx run-many -t test (Jest, ts-jest preset)
pnpm nx test <project>              # test a single project
pnpm lint                           # nx run-many -t lint
pnpm prettier                       # nx run-many -t prettier (--check)
```

Running a single test file (Jest, e.g. inside `apps/backend`):
```bash
cd apps/backend && npx jest supabase/functions/_shared/jobListParser.test.ts
```

Supabase (from `apps/backend`):
```bash
cd apps/backend
pnpm start                          # supabase start (local stack, dashboard at localhost:54323)
pnpm dev:local                      # supabase functions serve
supabase functions deploy <name>    # deploy a single Edge Function — run from Mac
```

Git hooks (Husky, already wired — do not bypass with `--no-verify`):
- `pre-commit` → `lint-staged` (ESLint + Prettier on staged files; backend files use `apps/backend`'s own ESLint config, see `lint-staged.config.js`)
- `commit-msg` → commitlint (Conventional Commits)
- `pre-push` → `pnpm typecheck`

---

## Key Features (Implemented)

- 7 French job board parsers: France Travail, WTTJ, HelloWork, Cadremploi, APEC, Meteojob (HTML/Angular SSR), Google Jobs (JobSpy)
- LinkedIn & Indeed via JobSpy worker (Fly.io); Google Jobs also via JobSpy (site='google')
- Cron auto-scan every 30 minutes
- Google OAuth + email auth (Supabase Auth)
- Email templates: welcome, newJobAlert, trialReminder (J-3 / J-0)
- Pro: company blacklist (`/blacklist`), applied when scans insert jobs (`scan-urls`, `cron-scan`)
- No AI features: custom job sites and the AI exclusion filter were removed 2026-09-16 (no LLM provider configured)

---

## Pricing & Subscription Logic

No free plan. Two plans only:

| Plan | Monthly | Annual |
|------|---------|--------|
| Basic | 4,99€ | 41,90€ |
| Pro | 14,99€ | 125,90€ |

**Stripe Price IDs (LIVE, account `acct_1TggbNV05CSUPvQv`, created 2026-09-16):**
- Basic monthly: `price_1UGQGDV05CSUPvQveeN8BJSg`
- Basic annual: `price_1UGQGDV05CSUPvQvf3cJ4zwO`
- Pro monthly: `price_1UGQGDV05CSUPvQv1UbCvLXH`
- Pro annual: `price_1UGQGEV05CSUPvQvXOombR5L`

Old test-mode IDs (`price_1Tk1X4V059EuUi4m…`, `price_1Tk1XSV059EuUi4m…`, `price_1Tk1XjV059EuUi4m…`) are no
longer referenced in code. Live webhook endpoint: `we_1UGQGzV05CSUPvQvX1YlrRML` (API version
`2026-05-27.dahlia`). Live portal config: `bpc_1UGQH4V05CSUPvQvqe9gAdqq` (default, cancel at period end).

**TVA:** franchise en base — "TVA non applicable, art. 293 B du CGI" on CGV, mentions légales, `/upgrade`.
No Stripe Tax.

**Trial:** 7 days from signup, no credit card required (`payment_method_collection: if_required`)
- New accounts: `plan='basic'`, `trial_ends_at = now() + 7 days`
- Trial is granted once per account: `createCheckoutSession` passes the *remaining* signup trial as
  `subscription_data[trial_end]` (only if > 48h left, Stripe's minimum), never a fresh 7 days, and none
  for accounts that already had a Stripe customer
- `scan-urls` / `cron-scan` block access if trial expired without active subscription
- Dashboard: orange banner (trial active) / red banner (trial expired, CTA "S'abonner")

**Checkout / plan changes:** an account with an active subscription never gets a second Checkout —
`createCheckoutSession` opens the Stripe portal's `subscription_update` flow instead (portal allows
Basic ↔ Pro, monthly/annual, `trial_update_behavior=continue_trial`). Existing Stripe customer is reused.

**Stripe webhook:** plan detection via Price ID (not metadata). `customer.subscription.updated/deleted`
only apply to the user's *current* subscription (`profiles.stripe_subscription_id`); events about any
other subscription are ignored — otherwise cancelling a stale duplicate would expire the user's access.

---

## Branding

- Logo: radar/cible bleu + point ambre
- Name: "alert" (noir) + "emploi" (bleu #2563EB)
- Slogan: "TROUVEZ EN PREMIER"

| Token | Value |
|-------|-------|
| primary | `#2563EB` |
| dark | `#1E40AF` |
| accent | `#F59E0B` |
| background | `#F1EFE8` |
| text | `#1E293B` |
| muted | `#64748B` |
| light | `#DBEAFE` |

---

## Architecture Notes

### Supabase Edge Functions
- Cannot access files outside their own directory during deployment
- Shared libraries must be copied into `_shared/`
- Package references must use `@alertemploi/core` (not the original `@first2apply/core`)
- All `deno.json` files must reflect the rebrand

### Scraping
- JobSpy (Python/Fly.io): LinkedIn + Indeed
- Custom parsers: France Travail, WTTJ, HelloWork, Cadremploi, APEC
- Browserless: JS-heavy job board pages
- France Travail API is blocked by SonicWall at Quentin's workplace — works fine from the dev server (192.168.1.77)
- **SMTP MailerSend** (2026-11-17) : Supabase Auth configuré avec SMTP custom `smtp.mailersend.net:587`
  (credentials dans Supabase Dashboard → Authentication → SMTP Settings, ne pas stocker ici) —
  fix pour l'erreur `535 Authentication failed` du relay Supabase natif.
  Le relay natif Supabase échouait pour les nouveaux inscrits (pbon92, toffogris) avant ce fix.

### Stripe
- Use `window.location.href` for Stripe Checkout redirects (Safari blocks `window.open()`)
- Webhook plan detection: always use Price IDs, never subscription metadata
- Subscription cancellation by customers: always deferred (end of period, portal config)
- Stripe customer emails (FR): successful payments, upcoming renewals, trial ending, card payment failure; payment updates go through Stripe's hosted page (irreversible choice made 2026-09-17)
- Invoice footer: "TVA non applicable, art. 293 B du CGI"

---

## Dev Environment

- **Serveur 192.168.1.77** — tout le code tourne ici (Claude Code, git, CLI Supabase v2.117.0 à `/home/claudecode/.local/bin/supabase`)
- L'utilisateur se connecte depuis son PC Windows — aucun outil installé dessus
- `git push` et `supabase functions deploy` s'exécutent directement sur le serveur
- Si `supabase functions deploy` échoue avec "Access token not provided" → lancer `supabase login` dans un terminal sur le serveur

---

## Email Templates (MailerSend — 3 max on free plan)

1. `welcome` — sent on signup
2. `newJobAlert` — sent when new jobs match user criteria
3. `trialReminder` — J-3 and J-0 before trial ends

---

## Launch Status (Stripe LIVE since 2026-09-16)

Live end-to-end verified 2026-09-17 with the founder's own account: Checkout → webhook → `profiles`
updated (Pro, trial), `cron-scan` inserted 50 real jobs (LinkedIn + Indeed), duplicate subscription
cancelled without affecting access.

### Funnel test (2026-11-17) — résultats
Testé end-to-end avec compte `+test2` (supprimé après test) :
- **Email confirmation** : reçu via MailerSend SMTP ✅ (fix SMTP appliqué ce jour)
- **Connexion** : OK ✅
- **Création d'alerte** : OK ✅
- **Scan immédiat** (`after()`) : 151 offres France Travail insérées en ~6 secondes ✅
- **Affichage des offres** : liste bien chargée après reload ✅
- **Page /upgrade** : plans affichés, toggle mensuel/annuel, essai 7j Pro 0,99€ ✅
- **Stripe Checkout** : redirection OK, "Essayez alertemploi Basic — 7 jours gratuits, puis 41,90€/an" ✅
  (essai depuis signup bien relayé via `subscription_data[trial_end]`)
- **welcome email** : `send-welcome-email` → 200 at 21:45:03 UTC ✅ (confirmé dans les logs)

### Still open
- **Company blacklist** exclusion not yet observed on a real scan (code path deployed, `cron-scan` works).
- **Auth hardening** ✅ : Cloudflare Turnstile (invisible) sur register/login/forgot-password (2026-11-15) ;
  `password_min_length` = 8 et `security_update_password_require_reauthentication` = true (2026-12-01, via Management API).
- **Local checks**: `pnpm typecheck` confirmé sans erreur sur webapp + core (2026-11-15) via `npx tsc --noEmit`.
  Husky/lint-staged ne tourne pas sur le serveur (pnpm non dans PATH système) — Vercel build reste le garde-fou.
- `scan_queue` table: unused, locked down (RLS, no policies), deliberately left in place.
- **Email engagement/re-engagement** : séquence complète déployée le 2026-12-01 — `send-trial-reengagement` (J+1/J+7), `send-engagement` (activation J+2 + rétention abonnés), `send-weekly-summary` (lundi 08h UTC).

### Bundle optimizations (2026-11-17)
- `sideEffects: false` dans `@alertemploi/ui/package.json`
- Supprimé : `embla-carousel-react`, `carousel.tsx`, `@radix-ui/react-progress`, `@radix-ui/react-slider`
- `optimizePackageImports: ['lucide-react', '@alertemploi/ui']` dans `next.config.ts`
- `@next/bundle-analyzer` ajouté (désactivé en prod, activer avec `ANALYZE=true pnpm build`)
- Chunk vendor 966KB (UI + Zod + Luxon) est normal. Luxon (~70KB gzip) = seul levier restant si besoin.

### Operational notes
- **Logs**: Management API log explorer — `GET api.supabase.com/v1/projects/{ref}/analytics/endpoints/logs.all`
  with `sql=select timestamp, event_message from function_logs ...` (the CLI has no `functions logs`).
- **SQL without `supabase link`**: `POST api.supabase.com/v1/projects/{ref}/database/query` with a
  personal access token. No local migration history — schema/grant changes are applied to the remote DB.
- **pg_cron jobs** (10 active):
  - `auto-scan-jobs` every 30 min → `cron-scan`
  - `daily-health-check` daily 05:00 UTC → `health-check` (checks jobs inserted + emails sent in last 24h, emails report to founder)
  - `daily-trial-reminders` daily 09:00 → `send-trial-reminder`
  - `daily-midtrial-nudge` daily 10:00 UTC → `send-midtrial-nudge` (J+3 : offres détectées + jours restants)
  - `daily-review-requests` daily 10:00 UTC → `send-review-request` (J+3 après fin d'essai : demande d'avis)
  - `daily-trial-reengagement` daily 11:00 UTC → `send-trial-reengagement` (essais expirés J+1/J+7 non convertis)
  - `daily-engagement` daily 12:00 UTC → `send-engagement` (activation J+2 + rétention abonnés sans lien)
  - `send-onboarding-reminder` toutes les 30 min (:15 et :45) → `send-onboarding-reminder` (H+1 après inscription si aucun lien créé)
  - `hourly-watchdog` every hour (:10) → `watchdog` (alerte si scan en panne depuis 4h, cooldown 3h)
  - `weekly-summary` every Monday 08:00 UTC → `send-weekly-summary` (résumé hebdo offres)
  `cron.job` stores `F2A_WEBHOOK_SECRET` in plaintext in its command (standard pg_cron + pg_net pattern, not API-exposed).
- **Postgres grants gotcha**: new functions get `EXECUTE` for `PUBLIC`; revoking from `anon`/`authenticated`
  alone does nothing — revoke from `PUBLIC`.
- **Service-role inserts**: column defaults like `user_id = auth.uid()` are NULL under `service_role`;
  set `user_id` explicitly (this silently broke every `cron-scan` insert until 2026-09-16).
- Temporary launch credentials (Stripe restricted key, Supabase/Vercel tokens) were revoked 2026-09-17.

### Security history (all fixed)
- 2026-07-23: `profiles` RLS let any user `PATCH` themselves to Pro (UPDATE now limited to
  `email_alerts_enabled`, `alert_frequency`, with `WITH CHECK`); `get_user_id_by_email` / `is_pro_user`
  callable by `anon` (EXECUTE now `service_role` only); webhook trusted buyer-editable checkout email
  (now `client_reference_id` first); Mezmo logger crashed functions and leaked its API key (key removed,
  console logger fallback).
- 2026-09-16/17: SSRF guard kept (`urlSafety.ts`) though custom sites were removed; webhook no longer
  lets a stale subscription's events overwrite/expire the current one; duplicate subscriptions blocked.
