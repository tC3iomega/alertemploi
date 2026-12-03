'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePostHog } from 'posthog-js/react';
import { createCheckoutSession, createTrialCheckoutSession } from '@/app/actions';
import styles from './upgrade.module.css';
import { Logo } from '@/app/components/Logo';

const BASIC_FEATURES = [
  { label: 'Alertes illimitées', included: true },
  { label: 'Tous les job boards (9 sources)', included: true },
  { label: 'Scan toutes les 30 minutes', included: true },
  { label: 'Alertes email instantanées', included: true },
  { label: 'Filtres de mots-clés sur le titre', included: true },
  { label: 'Score de complétude par offre', included: true },
  { label: 'Notes personnelles par offre', included: true },
  { label: 'Matching CV / offre par IA (score 0–100)', included: true },
  { label: 'Essai 7 jours gratuit', included: true },
];

const PRO_FEATURES = [
  { label: 'Tout Basic, plus :', included: true },
  { label: 'Blacklist entreprises — leurs offres disparaissent', included: true },
  { label: 'Support prioritaire par email', included: true },
  { label: 'Accès aux nouvelles sources en avant-première', included: true },
];

export default function UpgradePage() {
  const router = useRouter();
  const posthog = usePostHog();
  const [loading, setLoading] = useState<string | null>(null);
  const [trialLoading, setTrialLoading] = useState(false);
  const [isAnnual, setIsAnnual] = useState(true);

  const basicMonthlyPriceId = 'price_1UGQGDV05CSUPvQveeN8BJSg';
  const basicYearlyPriceId = 'price_1UGQGDV05CSUPvQvf3cJ4zwO';
  const proMonthlyPriceId = 'price_1UGQGDV05CSUPvQv1UbCvLXH';
  const proYearlyPriceId = 'price_1UGQGEV05CSUPvQvXOombR5L';

  async function handleTrialCheckout() {
    setTrialLoading(true);
    const { url } = await createTrialCheckoutSession();
    window.location.href = url;
    setTrialLoading(false);
  }

  async function handleCheckout(priceId: string) {
    setLoading(priceId);
    const tier = priceId.includes('1UGQGDV') ? 'basic' : 'pro';
    const cadence = isAnnual ? 'annual' : 'monthly';
    posthog?.capture('checkout_started', { tier, cadence, price_id: priceId });
    const formData = new FormData();
    formData.set('priceId', priceId);
    const { url } = await createCheckoutSession(formData);
    window.location.href = url;
    setLoading(null);
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ae-bg)', fontFamily: 'inherit' }}>

      {/* Nav */}
      <nav className={styles.nav}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Logo />
        </Link>
        <button
          onClick={() => router.back()}
          style={{
            fontSize: 13, color: 'var(--ae-text-muted)', background: 'none',
            border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
          }}
        >
          ← Retour
        </button>
      </nav>

      <div style={{ maxWidth: 920, margin: '0 auto', padding: '56px 24px' }}>

        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: 44 }}>
          <h1 style={{
            fontSize: 34, fontWeight: 700, color: 'var(--ae-text)',
            letterSpacing: -0.8, marginBottom: 12,
          }}>
            Postulez avant les autres
          </h1>
          <p style={{ fontSize: 15, color: 'var(--ae-text-muted)', lineHeight: 1.7, maxWidth: 480, margin: '0 auto 8px' }}>
            Les recruteurs lisent les premiers dossiers en priorité. Alertemploi vous avertit dès la publication — avant la plupart des candidats.
          </p>
          <p style={{ fontSize: 13, color: 'var(--ae-text-subtle)', lineHeight: 1.5 }}>
            Sans engagement · Annulez à tout moment
          </p>
        </div>

        {/* Paid trial card */}
        <div style={{
          background: 'var(--ae-surface)', border: '2px solid var(--ae-accent)',
          borderRadius: 14, padding: '24px 28px', marginBottom: 32,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20,
          flexWrap: 'wrap',
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-muted)', marginBottom: 6 }}>
              Vous voulez tester le plan Pro ?
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ae-text)' }}>
              Essai 7 jours pour 0,99€
            </div>
            <div style={{ fontSize: 13, color: 'var(--ae-text-muted)', marginTop: 4 }}>
              Accès complet <strong>Pro</strong> · Paiement unique · Pas d&apos;abonnement automatique
            </div>
          </div>
          <button
            onClick={handleTrialCheckout}
            disabled={trialLoading || !!loading}
            style={{
              padding: '11px 24px', background: trialLoading ? 'var(--ae-surface-3)' : 'var(--ae-accent)',
              color: '#1E293B', fontSize: 14, fontWeight: 600,
              border: 'none', borderRadius: 9, cursor: (trialLoading || !!loading) ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap', flexShrink: 0,
            }}
          >
            {trialLoading ? 'Chargement...' : 'Commencer l’essai — 0,99€'}
          </button>
        </div>

        {/* Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 32 }}>
          <span style={{ fontSize: 14, fontWeight: isAnnual ? 400 : 500, color: isAnnual ? 'var(--ae-text-muted)' : 'var(--ae-text)' }}>
            Mensuel
          </span>
          <div
            onClick={() => setIsAnnual(!isAnnual)}
            style={{
              width: 48, height: 26, background: 'var(--ae-primary-bg)',
              borderRadius: 13, position: 'relative', cursor: 'pointer', flexShrink: 0,
            }}
          >
            <div style={{
              width: 20, height: 20, background: 'var(--ae-surface)', borderRadius: '50%',
              position: 'absolute', top: 3,
              left: isAnnual ? 25 : 3, transition: 'left 0.2s',
            }} />
          </div>
          <span style={{ fontSize: 14, fontWeight: isAnnual ? 500 : 400, color: isAnnual ? 'var(--ae-text)' : 'var(--ae-text-muted)' }}>
            Annuel
          </span>
          <span style={{
            background: 'var(--ae-green-bg)', color: 'var(--ae-green-text)',
            fontSize: 11, fontWeight: 500, padding: '3px 10px', borderRadius: 10,
          }}>-30%</span>
        </div>

        {/* Plans */}
        <div className={styles.plans}>

          {/* Basic */}
          <div style={{
            background: 'var(--ae-surface)', border: '2px solid var(--ae-primary)',
            borderRadius: 14, padding: 24, position: 'relative',
          }}>
            <div style={{
              position: 'absolute', top: -13, left: '50%', transform: 'translateX(-50%)',
              background: 'var(--ae-primary-bg)', color: 'white',
              fontSize: 11, fontWeight: 600, padding: '4px 14px', borderRadius: 20,
              whiteSpace: 'nowrap',
            }}>Recommandé</div>
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-muted)', marginBottom: 10 }}>Basic</div>
              <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--ae-text)', whiteSpace: 'nowrap' }}>
                {isAnnual ? '3,49€' : '4,99€'}{' '}
                <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--ae-text-muted)' }}>
                  /mois
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 4 }}>
                {isAnnual ? '41,90€/an · Essai 7 jours gratuit — sans CB' : 'Essai 7 jours gratuit — sans CB'}
              </div>
            </div>
            {BASIC_FEATURES.map((f) => (
              <div key={f.label} style={{
                fontSize: 12.5, color: 'var(--ae-text-body)',
                padding: '6px 0', borderBottom: '0.5px solid var(--ae-surface-3)',
                display: 'flex', gap: 8, alignItems: 'center',
              }}>
                <span style={{ color: 'var(--ae-primary)', fontWeight: 700 }}>✓</span>
                {f.label}
              </div>
            ))}
            <button
              onClick={() => handleCheckout(isAnnual ? basicYearlyPriceId : basicMonthlyPriceId)}
              disabled={!!loading}
              style={{
                width: '100%', padding: '11px 0', marginTop: 20,
                background: loading ? 'var(--ae-surface-3)' : 'var(--ae-primary-bg)',
                color: 'white', fontSize: 13, fontWeight: 600,
                border: 'none', borderRadius: 9,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading === (isAnnual ? basicYearlyPriceId : basicMonthlyPriceId) ? 'Chargement...' : "Démarrer l'essai gratuit"}
            </button>
          </div>

          {/* Pro */}
          <div style={{
            background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
            borderRadius: 14, padding: 24,
          }}>
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-muted)', marginBottom: 10 }}>Pro</div>
              <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--ae-text)', whiteSpace: 'nowrap' }}>
                {isAnnual ? '10,49€' : '14,99€'}{' '}
                <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--ae-text-muted)' }}>
                  /mois
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 4 }}>
                {isAnnual ? '125,90€/an · Essai 7 jours gratuit — sans CB' : 'Essai 7 jours gratuit — sans CB'}
              </div>
            </div>
            {PRO_FEATURES.map((f) => (
              <div key={f.label} style={{
                fontSize: 12.5, color: 'var(--ae-text-body)',
                padding: '6px 0', borderBottom: '0.5px solid var(--ae-surface-3)',
                display: 'flex', gap: 8, alignItems: 'center',
              }}>
                <span style={{ color: 'var(--ae-primary)', fontWeight: 700 }}>✓</span>
                {f.label}
              </div>
            ))}
            <button
              onClick={() => handleCheckout(isAnnual ? proYearlyPriceId : proMonthlyPriceId)}
              disabled={!!loading}
              style={{
                width: '100%', padding: '11px 0', marginTop: 20,
                background: 'var(--ae-surface)',
                color: 'var(--ae-primary)', fontSize: 13, fontWeight: 600,
                border: '1.5px solid var(--ae-primary)', borderRadius: 9,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading === (isAnnual ? proYearlyPriceId : proMonthlyPriceId) ? 'Chargement...' : "Démarrer l'essai gratuit"}
            </button>
          </div>
        </div>

        {/* Garantie */}
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--ae-text-subtle)' }}>
          🔒 Paiement sécurisé par Stripe · Annulation à tout moment · Pas de frais cachés
        </p>
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 8 }}>
          TVA non applicable, art. 293 B du CGI.
        </p>
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 8 }}>
          En vous abonnant, vous acceptez nos{' '}
          <Link href="/cgv" style={{ color: 'var(--ae-text-muted)' }}>conditions générales de vente</Link>.
        </p>

      </div>
    </div>
  );
}

