'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Job, Link as LinkType, Profile } from '@alertemploi/core';
import { createPortalSession } from '../actions';

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function relativeTime(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return 'à l\'instant';
  if (mins < 60) return `il y a ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `il y a ${hrs}h`;
  return `il y a ${Math.floor(hrs / 24)}j`;
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ae-primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ae-primary)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ae-amber-icon)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export function DashboardClient({
  links,
  profile,
  recentJobs,
  scanStats,
}: {
  links: LinkType[];
  profile: Profile | null;
  recentJobs: Job[];
  scanStats: { newCount: number; thisWeek: number; filtered: number };
}) {
  const activeLinks = links.filter((l) => l.is_active);
  const lastScan = activeLinks.reduce<string | null>((acc, l) => {
    if (!l.last_scraped_at) return acc;
    if (!acc) return l.last_scraped_at;
    return new Date(l.last_scraped_at) > new Date(acc) ? l.last_scraped_at : acc;
  }, null);
  const scanMinsAgo = lastScan ? Math.floor((Date.now() - new Date(lastScan).getTime()) / 60000) : null;
  const trialDays = profile ? daysUntil(profile.trial_ends_at) : null;
  const hasActiveSubscription = profile?.subscription_ends_at
    ? new Date(profile.subscription_ends_at) > new Date()
    : false;
  const isOnTrial = trialDays !== null && trialDays > 0 && !hasActiveSubscription;
  const trialExpired = trialDays !== null && trialDays <= 0 && !hasActiveSubscription;
  const [portalLoading, setPortalLoading] = useState(false);

  async function handleManageBilling() {
    setPortalLoading(true);
    try {
      const { url } = await createPortalSession();
      window.location.href = url;
    } catch (e) {
      setPortalLoading(false);
      alert('Impossible d\'ouvrir le portail de facturation. Veuillez réessayer.');
    }
  }
  const isPro = profile?.plan === 'pro' && hasActiveSubscription;

  return (
    <div style={{ padding: "20px 16px 32px" }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--ae-text)', margin: '16px 0 6px' }}>
        Tableau de bord
      </h1>
      <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', marginBottom: 24 }}>
        Voici un aperçu de votre activité.
      </p>

      {/* Trial / Plan banner */}
      {isOnTrial && (
        <div style={{
          background: 'var(--ae-amber-bg)', border: '1px solid var(--ae-amber-border)',
          borderRadius: 10, padding: '14px 16px', marginBottom: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <ClockIcon />
            <span style={{ fontSize: 13, color: 'var(--ae-amber-text-strong)', flex: 1 }}>
              <strong>{trialDays} jour{trialDays !== 1 ? 's' : ''}</strong> restant{trialDays !== 1 ? 's' : ''} sur votre essai gratuit.
            </span>
          </div>
          <div style={{ background: 'var(--ae-amber-border)', borderRadius: 4, height: 4, marginBottom: 12, overflow: 'hidden' }}>
            <div style={{ background: 'var(--ae-amber-icon)', height: '100%', width: `${Math.max(0, Math.min(100, (trialDays / 7) * 100))}%`, borderRadius: 4, transition: 'width 0.3s' }} />
          </div>
          <Link href="/upgrade" style={{
            display: 'block', textAlign: 'center',
            fontSize: 13, fontWeight: 600, color: '#1E293B',
            background: 'var(--ae-accent)', padding: '9px 0', borderRadius: 8,
            textDecoration: 'none',
          }}>
            S&apos;abonner — sans CB pendant l&apos;essai →
          </Link>
        </div>
      )}

      {trialExpired && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'var(--ae-red-bg)', border: '1px solid var(--ae-red-border)',
          borderRadius: 10, padding: '12px 16px', marginBottom: 20,
        }}>
          <ClockIcon />
          <span style={{ fontSize: 13, color: 'var(--ae-red-text)', flex: 1 }}>
            <strong>Votre essai est terminé.</strong> Passez à l&apos;abonnement pour continuer.
          </span>
          <Link href="/upgrade" style={{
            fontSize: 12, fontWeight: 600, color: 'white', textDecoration: 'none',
            whiteSpace: 'nowrap', background: 'var(--ae-red-bg-strong)', padding: '6px 12px', borderRadius: 7,
          }}>
            S&apos;abonner
          </Link>
        </div>
      )}

      {profile?.stripe_customer_id && (
        <button
          onClick={handleManageBilling}
          disabled={portalLoading}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            width: '100%', fontSize: 13, fontWeight: 500, color: 'var(--ae-primary)',
            background: 'var(--ae-surface)', border: '1px solid var(--ae-border)', borderRadius: 10,
            padding: '11px 0', marginBottom: 20, cursor: portalLoading ? 'not-allowed' : 'pointer',
            opacity: portalLoading ? 0.6 : 1,
          }}
        >
          {portalLoading ? 'Chargement...' : 'Gérer mon abonnement et mes moyens de paiement'}
        </button>
      )}

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 12 }}>
        <Link href="/jobs/list/new" style={{
          background: 'var(--ae-surface)', borderRadius: 12, border: '0.5px solid var(--ae-border)',
          padding: 18, textDecoration: 'none', display: 'block',
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9, background: 'var(--ae-blue-bg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10,
          }}>
            <BellIcon />
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ae-text)' }}>{scanStats.newCount}</div>
          <div style={{ fontSize: 12, color: 'var(--ae-text-muted)' }}>Nouvelles offres</div>
        </Link>

        <Link href="/links" style={{
          background: 'var(--ae-surface)', borderRadius: 12, border: '0.5px solid var(--ae-border)',
          padding: 18, textDecoration: 'none', display: 'block',
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9, background: 'var(--ae-blue-bg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10,
          }}>
            <LinkIcon />
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ae-text)' }}>{activeLinks.length}</div>
          <div style={{ fontSize: 12, color: 'var(--ae-text-muted)' }}>Alerte{activeLinks.length !== 1 ? 's' : ''} active{activeLinks.length !== 1 ? 's' : ''}</div>
        </Link>
      </div>

      {/* Stats hebdo */}
      <div style={{
        display: 'flex', gap: 0,
        background: 'var(--ae-surface)', borderRadius: 10, border: '0.5px solid var(--ae-border)',
        marginBottom: lastScan ? 8 : 24, overflow: 'hidden',
      }}>
        <Link href="/jobs/list/new" style={{
          flex: 1, padding: '10px 14px', textDecoration: 'none',
          borderRight: '0.5px solid var(--ae-border)',
        }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ae-text)' }}>{scanStats.thisWeek}</div>
          <div style={{ fontSize: 11, color: 'var(--ae-text-muted)' }}>offres cette semaine</div>
        </Link>
        <Link href="/jobs/list/excluded_by_advanced_matching" style={{
          flex: 1, padding: '10px 14px', textDecoration: 'none',
        }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: scanStats.filtered > 0 ? 'var(--ae-text-muted)' : 'var(--ae-text-subtle)' }}>{scanStats.filtered}</div>
          <div style={{ fontSize: 11, color: 'var(--ae-text-muted)' }}>filtrées par vos règles</div>
        </Link>
      </div>

      {/* Derniers scan */}
      {lastScan && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--ae-surface)', borderRadius: 10, border: '0.5px solid var(--ae-border)',
          padding: '10px 14px', marginBottom: 24,
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
            background: scanMinsAgo !== null && scanMinsAgo < 90 ? '#22C55E' : '#F59E0B',
          }} />
          <span style={{ fontSize: 12, color: 'var(--ae-text-muted)' }}>
            Dernier scan {relativeTime(lastScan)}
            {scanMinsAgo !== null && scanMinsAgo < 90
              ? ' — vos alertes sont actives'
              : ' — prochain scan dans quelques minutes'}
          </span>
        </div>
      )}

      {/* No links yet — call to action */}
      {links.length === 0 && (
        <div style={{
          background: 'var(--ae-blue-bg-soft)', border: '1px solid var(--ae-blue-bg)',
          borderRadius: 12, padding: 22, marginBottom: 24, textAlign: 'center',
        }}>
          <p style={{ fontSize: 14, color: 'var(--ae-primary-strong)', marginBottom: 14, lineHeight: 1.6 }}>
            Vous n'avez pas encore d'alerte. Créez-en une pour commencer à recevoir des offres.
          </p>
          <Link href="/links/new" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'var(--ae-primary-bg)', color: 'white', fontSize: 13, fontWeight: 600,
            padding: '9px 18px', borderRadius: 8, textDecoration: 'none',
          }}>
            <PlusIcon />
            Créer une alerte
          </Link>
        </div>
      )}

      {/* Recent jobs preview */}
      {recentJobs.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ae-text)' }}>Dernières offres</h2>
            <Link href="/jobs/list/new" style={{
              fontSize: 12, color: 'var(--ae-primary)', textDecoration: 'none',
              display: 'flex', alignItems: 'center', gap: 3,
            }}>
              Tout voir <ArrowRightIcon />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentJobs.slice(0, 3).map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} style={{
                background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
                borderRadius: 10, padding: '12px 14px', textDecoration: 'none',
                display: 'block',
              }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)', marginBottom: 3 }}>
                  {job.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ae-text-subtle)' }}>
                  {job.companyName}{job.location ? ` · ${job.location}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Quick action: new alert (always visible if links exist) */}
      {links.length > 0 && (
        <Link href="/links/new" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          fontSize: 13, fontWeight: 500, color: 'var(--ae-primary)',
          border: '1px dashed var(--ae-blue-border-strong)', borderRadius: 10,
          padding: '12px 0', textDecoration: 'none', marginTop: 12,
        }}>
          <PlusIcon />
          Ajouter une autre alerte
        </Link>
      )}
    </div>
  );
}

