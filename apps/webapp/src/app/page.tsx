'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './page.module.css';
import { BOARDS } from './alertes/boards';
import { createClient } from '@/lib/supabase/client';


const FEATURES = [
  {
    title: 'Scan toutes les 30 min',
    desc: `Vos alertes sont analysées 24h/24, 7j/7. Les nouvelles offres sont détectées dès leur publication.`,
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <circle cx="10" cy="10" r="3" fill="var(--ae-primary)" />
        <line x1="15.5" y1="4.5" x2="19" y2="1.5" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="19.5" cy="1" r="1.5" fill="var(--ae-accent)" />
      </svg>
    ),
  },
  {
    title: 'Alertes par email',
    desc: 'Recevez un récapitulatif des nouvelles offres directement dans votre boîte mail, sans vous connecter.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="2" y="4" width="16" height="12" rx="2" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <polyline points="2,4 10,11 18,4" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: '9 job boards',
    desc: `France Travail, APEC, Cadremploi, HelloWork, Welcome to the Jungle, LinkedIn, Indeed, Meteojob et Google Jobs.`,
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="2" y="2" width="16" height="16" rx="3" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="7" x2="14" y2="7" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="10" x2="11" y2="10" stroke="var(--ae-primary)" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    title: 'Vos critères exacts',
    desc: `Collez l'URL de votre recherche sur chaque site. Alertemploi surveille exactement ce que vous cherchez.`,
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="9" cy="9" r="6" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="13.5" y1="13.5" x2="18" y2="18" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Postulez dans les 2 premières heures',
    desc: 'Les recruteurs lisent rarement au-delà des 50 premiers CVs. Être parmi les premiers candidats n\'est pas un avantage marginal — c\'est décisif.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <polyline points="7,10 9,12 13,8" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Filtres de mots-clés',
    desc: 'Excluez automatiquement les stages, alternances, postes seniors ou tout autre terme indésirable du titre des offres.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <line x1="3" y1="5" x2="17" y2="5" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="6" y1="10" x2="14" y2="10" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="9" y1="15" x2="11" y2="15" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Tableau de bord complet',
    desc: 'Consultez et gérez toutes vos offres depuis un espace centralisé. Marquez-les comme postulé, favori ou rejeté.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="3" y="2" width="14" height="16" rx="2" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="7" x2="14" y2="7" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="10" x2="14" y2="10" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="13" x2="10" y2="13" stroke="var(--ae-primary)" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    title: 'Score de complétude',
    desc: 'Quatre indicateurs colorés vous montrent en un coup d\'œil si l\'offre contient la localisation, le type de contrat, le salaire et une description détaillée.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="5" cy="10" r="2.5" fill="#22c55e" />
        <circle cx="10" cy="10" r="2.5" fill="#22c55e" />
        <circle cx="15" cy="10" r="2.5" fill="var(--ae-primary)" opacity="0.25" />
        <circle cx="5" cy="10" r="2.5" stroke="var(--ae-primary)" strokeWidth="1" opacity="0.4" />
        <circle cx="10" cy="10" r="2.5" stroke="var(--ae-primary)" strokeWidth="1" opacity="0.4" />
        <circle cx="15" cy="10" r="2.5" stroke="var(--ae-primary)" strokeWidth="1" opacity="0.4" />
      </svg>
    ),
  },
  {
    title: 'Notes personnelles',
    desc: 'Ajoutez vos observations, contacts ou prochaines étapes directement sur chaque offre. Vos notes sont privées et accessibles à tout moment.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="3" y="3" width="11" height="14" rx="2" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="7" x2="11" y2="7" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="10" x2="11" y2="10" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <line x1="6" y1="13" x2="9" y2="13" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <circle cx="15.5" cy="14.5" r="3" fill="var(--ae-accent)" />
        <line x1="15.5" y1="13" x2="15.5" y2="16" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="14" y1="14.5" x2="17" y2="14.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Matching CV / offre par IA',
    desc: 'Collez votre CV une fois, obtenez un score de compatibilité 0–100 sur chaque offre avec l\'explication des points forts et des lacunes. Disponible sur tous les plans payants.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="var(--ae-primary)" strokeWidth="1.5" />
        <path d="M7 10.5 L9 12.5 L13 8" stroke="var(--ae-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="17" cy="4" r="3" fill="var(--ae-accent)" />
        <line x1="17" y1="2.5" x2="17" y2="5.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="15.5" y1="4" x2="18.5" y2="4" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    ),
  },
];

const FAQS = [
  {
    q: "Comment fonctionne Alertemploi ?",
    a: "Vous ajoutez l'URL de votre recherche sur un job board. Alertemploi la scanne toutes les 30 minutes et vous envoie un email dès qu'une nouvelle offre apparaît.",
  },
  {
    q: "Faut-il une carte bancaire pour l'essai gratuit ?",
    a: "Aucune carte bancaire n'est demandée à l'inscription. Profitez de 7 jours d'essai gratuit, sans engagement.",
  },
  {
    q: "Quels job boards sont supportés ?",
    a: "France Travail, APEC, Cadremploi, HelloWork, Welcome to the Jungle, LinkedIn, Indeed, Meteojob et Google Jobs.",
  },
  {
    q: "Puis-je annuler à tout moment ?",
    a: "Oui, sans engagement. Vous pouvez annuler votre abonnement depuis votre espace personnel à tout moment.",
  },
  {
    q: "Puis-je filtrer les offres indésirables ?",
    a: "Oui. Configurez des mots-clés à exclure (stage, alternance, senior, freelance…) : toute offre dont le titre contient l'un de ces termes est automatiquement écartée lors du scan. Disponible sur tous les plans.",
  },
  {
    q: "Quelle est la différence entre Basic et Pro ?",
    a: "Les deux plans incluent les alertes illimitées, tous les job boards, le scan toutes les 30 minutes, les filtres de mots-clés, les notes personnelles et le matching CV/offre par IA. Le plan Pro ajoute une blacklist d'entreprises (leurs offres disparaissent de vos résultats), un support prioritaire par email, et un accès en avant-première aux nouvelles sources.",
  },
];

function Logo({ size = 'md', theme = 'light' }: { size?: 'sm' | 'md'; theme?: 'light' | 'dark' }) {
  const s = size === 'sm' ? 0.75 : 1;
  // theme="dark" = placed on the always-dark footer, so it uses fixed light values
  const textColor = theme === 'dark' ? '#E2E8F0' : 'var(--ae-text)';
  const blueColor = theme === 'dark' ? '#93C5FD' : 'var(--ae-primary)';
  const strokeColor = theme === 'dark' ? '#93C5FD' : 'var(--ae-primary)';
  return (
    <svg width={160 * s} height={36 * s} viewBox="0 0 160 36" xmlns="http://www.w3.org/2000/svg">
      <circle cx="16" cy="18" r="13" fill="none" stroke={strokeColor} strokeWidth="2.5" />
      <circle cx="16" cy="18" r="4.5" fill={strokeColor} />
      <line x1="25" y1="9" x2="31" y2="4" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32.5" cy="3" r="4" fill="var(--ae-accent)" />
      <text x="44" y="23" fontFamily="Arial, sans-serif" fontSize="19" fontWeight="700" fill={textColor} letterSpacing="-0.5">
        alert<tspan fill={blueColor}>emploi</tspan>
      </text>
      <text x="45" y="33" fontFamily="Arial, sans-serif" fontSize="8" fontWeight="400" fill={theme === 'dark' ? '#94A3B8' : 'var(--ae-text-subtle)'} letterSpacing="1.2">
        TROUVEZ EN PREMIER
      </text>
    </svg>
  );
}

export default function LandingPage() {
  const [isAnnual, setIsAnnual] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setIsLoggedIn(!!data.user);
    });
  }, []);

  const ctaHref = isLoggedIn ? '/dashboard' : '/auth/register';

  return (
    <div style={{ fontFamily: 'inherit', color: 'var(--ae-text)', background: 'var(--ae-bg)', overflowX: 'hidden' }}>

      {/* NAV */}
      <nav className={styles.nav}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Logo />
        </Link>
        <div className={styles.navLinks}>
          <a href="#features" className={styles.navLink} style={{ fontSize: 14, color: 'var(--ae-text-muted)', textDecoration: 'none' }}>Fonctionnalités</a>
          <a href="#pricing" className={styles.navLink} style={{ fontSize: 14, color: 'var(--ae-text-muted)', textDecoration: 'none' }}>Tarifs</a>
          <a href="#faq" className={styles.navLink} style={{ fontSize: 14, color: 'var(--ae-text-muted)', textDecoration: 'none' }}>FAQ</a>
          {isLoggedIn ? (
            <Link href="/dashboard" style={{
              fontSize: 14, fontWeight: 500, color: 'white',
              padding: '6px 10px', borderRadius: 8, background: 'var(--ae-primary-bg)',
              textDecoration: 'none', whiteSpace: 'nowrap',
            }} className={styles.navBtn}>Accéder au dashboard</Link>
          ) : (
            <>
              <Link href="/auth/login" style={{
                fontSize: 14, fontWeight: 500, color: 'var(--ae-primary)',
                padding: '6px 10px', borderRadius: 8, border: '1.5px solid var(--ae-primary)',
                textDecoration: 'none', background: 'transparent', whiteSpace: 'nowrap',
              }} className={styles.navBtn}>Se connecter</Link>
              <Link href="/auth/register" style={{
                fontSize: 14, fontWeight: 500, color: 'white',
                padding: '6px 10px', borderRadius: 8, background: 'var(--ae-primary-bg)',
                textDecoration: 'none', whiteSpace: 'nowrap',
              }} className={styles.navBtn}>Commencer</Link>
            </>
          )}
        </div>
      </nav>

      {/* HERO */}
      <section className={styles.hero}>
        <div style={{
          display: 'inline-block', background: 'var(--ae-amber-bg)', color: 'var(--ae-amber-text)',
          fontSize: 12, fontWeight: 500, padding: '5px 16px', borderRadius: 20,
          border: '1px solid var(--ae-amber-border)', marginBottom: 28,
        }}>
          Essai gratuit 7 jours — sans CB
        </div>

        <h1 className={styles.heroTitle}>
          Alerte emploi par email :<br />
          <span style={{ color: 'var(--ae-primary)' }}>les offres avant tout le monde</span>
        </h1>

        <p style={{
          fontSize: 18, color: 'var(--ae-text-muted)', lineHeight: 1.65,
          maxWidth: 560, margin: '0 auto 28px',
        }}>
          Une offre CDI reçoit en moyenne 200 candidatures en 48h.{' '}
          Les recruteurs s'arrêtent souvent aux 50 premiers CVs.{' '}
          Alertemploi scanne 9 job boards toutes les 30 minutes —{' '}
          <strong style={{ color: 'var(--ae-text)' }}>vous postulez avant les autres.</strong>
        </p>

        <div style={{ display: 'flex', gap: 20, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 36 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--ae-primary)' }}>9</span>
            <span style={{ fontSize: 13, color: 'var(--ae-text-muted)' }}>job boards surveillés</span>
          </div>
          <div style={{ width: 1, background: 'var(--ae-border)', alignSelf: 'stretch' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--ae-primary)' }}>30 min</span>
            <span style={{ fontSize: 13, color: 'var(--ae-text-muted)' }}>entre chaque scan</span>
          </div>
          <div style={{ width: 1, background: 'var(--ae-border)', alignSelf: 'stretch' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--ae-primary)' }}>3,49€</span>
            <span style={{ fontSize: 13, color: 'var(--ae-text-muted)' }}>par mois en annuel</span>
          </div>
        </div>

        <div style={{
          display: 'inline-flex', alignItems: 'flex-start', gap: 12,
          background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
          borderRadius: 12, padding: '14px 20px', maxWidth: 520,
          textAlign: 'left', marginBottom: 28,
        }}>
          <span style={{ fontSize: 20, flexShrink: 0, marginTop: 1 }}>⏱</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ae-text)', marginBottom: 4 }}>
              Pourquoi arriver en premier change tout
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ae-text-muted)', lineHeight: 1.65 }}>
              Les recruteurs traitent les candidatures dans l'ordre d'arrivée. Passé un certain seuil,
              beaucoup ne lisent plus. Être dans les <strong>2 premières heures</strong> après la publication
              d'une offre est un avantage concret — et c'est exactement ce qu'Alertemploi vous donne.
            </div>
          </div>
        </div>

        <div className={styles.heroCta}>
          <Link href={ctaHref} style={{
            fontSize: 16, fontWeight: 600, color: 'white',
            padding: '14px 32px', borderRadius: 10, background: 'var(--ae-primary-bg)',
            textDecoration: 'none',
          }}>{isLoggedIn ? 'Accéder au dashboard' : "Démarrer l'essai gratuit"}</Link>
          <a href="#features" className={styles.navLink} style={{
            fontSize: 16, fontWeight: 500, color: 'var(--ae-primary)',
            padding: '14px 32px', borderRadius: 10, background: 'var(--ae-surface)',
            border: '1.5px solid var(--ae-primary)', textDecoration: 'none',
          }}>Voir comment ça marche</a>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginRight: 4 }}>Surveille</span>
          {BOARDS.map(({ name: board }) => (
            <span key={board} style={{
              background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
              borderRadius: 20, padding: '5px 14px', fontSize: 12,
              color: 'var(--ae-text-secondary)', fontWeight: 500,
            }}>{board}</span>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className={styles.sectionBeige} style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 10, letterSpacing: -0.3 }}>
          Prêt en 2 minutes
        </h2>
        <p style={{ fontSize: 15, color: 'var(--ae-text-muted)', marginBottom: 44 }}>
          Pas d'extension, pas d'application. Juste une URL.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 24, maxWidth: 720, margin: '0 auto' }}>
          {[
            {
              step: '1',
              title: 'Faites votre recherche',
              desc: 'Allez sur France Travail, LinkedIn, WTTJ… et filtrez selon vos critères (métier, lieu, type de contrat).',
            },
            {
              step: '2',
              title: 'Copiez l\'URL',
              desc: 'Copiez l\'adresse de la page de résultats et collez-la dans Alertemploi en un clic.',
            },
            {
              step: '3',
              title: 'Postulez en premier',
              desc: 'Toutes les 30 minutes, on vérifie. Dès qu\'une offre apparaît, vous recevez un email — avant que la plupart des candidats aient ouvert le site.',
            },
          ].map((item) => (
            <div key={item.step} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: '50%',
                background: 'var(--ae-primary-bg)', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 18, fontWeight: 700, flexShrink: 0,
              }}>{item.step}</div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ae-text)' }}>{item.title}</div>
              <div style={{ fontSize: 13, color: 'var(--ae-text-muted)', lineHeight: 1.65 }}>{item.desc}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 40 }}>
          <Link href={ctaHref} style={{
            display: 'inline-block', fontSize: 15, fontWeight: 600, color: 'white',
            padding: '12px 28px', borderRadius: 9, background: 'var(--ae-primary-bg)',
            textDecoration: 'none',
          }}>Essayer gratuitement — sans CB</Link>
        </div>
      </section>

      {/* APP PREVIEW */}
      <section className={styles.preview}>
        <div style={{
          width: '100%', maxWidth: 780, background: 'var(--ae-surface)',
          borderRadius: 14, border: '0.5px solid var(--ae-border)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.08)', overflow: 'hidden',
        }}>
          <div style={{ background: '#1E293B', padding: '12px 18px', display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#FF5F57' }} />
            <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#FEBC2E' }} />
            <div style={{ width: 11, height: 11, borderRadius: '50%', background: '#28C840' }} />
            <div style={{
              flex: 1, background: '#334155', borderRadius: 6,
              padding: '4px 14px', fontSize: 11, color: '#CBD5E1',
              maxWidth: 280, margin: '0 auto', textAlign: 'center',
            }}>alertemploi.com/jobs/list/new</div>
          </div>
          <div style={{ padding: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {[
              { title: 'Développeur React — Paris', company: 'Société Générale', type: 'CDI' },
              { title: 'Product Manager Senior', company: 'BNP Paribas', type: 'CDI' },
              { title: 'UX Designer — Lyon', company: 'Capgemini', type: 'CDI' },
            ].map((job, i) => (
              <div key={i} style={{
                background: 'var(--ae-surface-2)', border: '0.5px solid var(--ae-border)',
                borderRadius: 10, padding: 14,
              }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--ae-text)', marginBottom: 4 }}>{job.title}</div>
                <div style={{ fontSize: 11, color: 'var(--ae-text-subtle)', marginBottom: 8 }}>{job.company} · {job.type}</div>
                <span style={{
                  background: 'var(--ae-blue-bg)', color: 'var(--ae-primary-strong)',
                  fontSize: 10, fontWeight: 500, padding: '2px 9px', borderRadius: 10,
                }}>Nouveau</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className={styles.section} style={{ background: 'var(--ae-surface)' }}>
        <h2 style={{ fontSize: 30, fontWeight: 700, textAlign: 'center', marginBottom: 10, letterSpacing: -0.5 }}>
          Pourquoi Alertemploi ?
        </h2>
        <p style={{ fontSize: 16, color: 'var(--ae-text-muted)', textAlign: 'center', marginBottom: 48, maxWidth: 480, margin: '0 auto 48px' }}>
          Arrêtez de vérifier manuellement les sites d'emploi. On s'en occupe.
        </p>
        <div className={styles.featuresGrid}>
          {FEATURES.map((f, i) => (
            <div key={i} style={{
              background: 'var(--ae-surface-2)', borderRadius: 12, padding: 24,
              border: '0.5px solid var(--ae-surface-3)',
            }}>
              <div style={{
                width: 40, height: 40, background: 'var(--ae-blue-bg)',
                borderRadius: 10, display: 'flex', alignItems: 'center',
                justifyContent: 'center', marginBottom: 14,
              }}>{f.icon}</div>
              <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 8 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: 'var(--ae-text-muted)', lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* JOB BOARDS */}
      <section className={styles.sectionBeige} style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 10, letterSpacing: -0.3 }}>
          Les sites surveillés
        </h2>
        <p style={{ fontSize: 15, color: 'var(--ae-text-muted)', marginBottom: 32 }}>
          9 job boards. Voir{' '}
          <Link href="/alertes" style={{ color: 'var(--ae-primary)' }}>comment créer une alerte sur chacun</Link>, les{' '}
          <Link href="/metiers" style={{ color: 'var(--ae-primary)' }}>conseils par métier</Link> ou le{' '}
          <Link href="/comparatif" style={{ color: 'var(--ae-primary)' }}>comparatif avec les alertes natives</Link>.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {BOARDS.map((board) => (
            <Link key={board.slug} href={`/alertes/${board.slug}`} style={{
              background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
              borderRadius: 10, padding: '12px 24px',
              fontSize: 14, fontWeight: 500, color: 'var(--ae-text-secondary)',
              textDecoration: 'none',
            }}>{board.name}</Link>
          ))}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className={styles.section} style={{ background: 'var(--ae-surface)' }}>
        <h2 style={{ fontSize: 30, fontWeight: 700, textAlign: 'center', marginBottom: 10, letterSpacing: -0.5 }}>
          Tarifs simples
        </h2>
        <p style={{ fontSize: 16, color: 'var(--ae-text-muted)', textAlign: 'center', marginBottom: 36 }}>
          7 jours d'essai gratuit, sans carte bancaire. Sans engagement, résiliable à tout moment.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 44 }}>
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
              width: 20, height: 20, background: 'var(--ae-surface)',
              borderRadius: '50%', position: 'absolute', top: 3,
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
        <div className={styles.pricingGrid}>
          <div style={{ border: '2px solid var(--ae-primary)', borderRadius: 14, padding: 24, position: 'relative' }}>
            <div style={{
              position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
              background: 'var(--ae-primary-bg)', color: 'white',
              fontSize: 10, fontWeight: 600, padding: '3px 12px', borderRadius: 20,
              whiteSpace: 'nowrap',
            }}>Populaire</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-muted)', marginBottom: 10 }}>Basic</div>
            <div style={{ fontSize: 32, fontWeight: 700, marginBottom: 6 }}>
              {isAnnual ? '3,49€' : '4,99€'}{' '}
              <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--ae-text-muted)' }}>
                /mois
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ae-text-muted)', marginBottom: 18, lineHeight: 1.5 }}>
              Essai gratuit 7 jours — sans CB.{isAnnual ? ' · 41,90€/an (économisez 18€).' : ''}
            </div>
            {['Alertes illimitées', 'Tous les job boards', 'Scan toutes les 30 min', 'Filtres de mots-clés', 'Notes personnelles par offre', 'Matching CV / offre par IA'].map((f) => (
              <div key={f} style={{ fontSize: 12.5, color: 'var(--ae-text-muted)', padding: '6px 0', borderBottom: '0.5px solid var(--ae-surface-3)', display: 'flex', gap: 8 }}>
                <span style={{ color: 'var(--ae-primary)', fontWeight: 700 }}>✓</span> {f}
              </div>
            ))}
            <Link href={isLoggedIn ? '/upgrade' : '/auth/register'} style={{
              display: 'block', textAlign: 'center', marginTop: 20,
              padding: '10px 0', borderRadius: 9, fontSize: 13, fontWeight: 600,
              border: '1.5px solid var(--ae-primary)', color: 'var(--ae-primary)', textDecoration: 'none',
            }}>Démarrer l'essai gratuit</Link>
          </div>
          <div style={{ border: '0.5px solid var(--ae-border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-muted)', marginBottom: 10 }}>Pro</div>
            <div style={{ fontSize: 32, fontWeight: 700, marginBottom: 6 }}>
              {isAnnual ? '10,49€' : '14,99€'}{' '}
              <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--ae-text-muted)' }}>
                /mois
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ae-text-muted)', marginBottom: 18, lineHeight: 1.5 }}>
              Essai gratuit 7 jours — sans CB.{isAnnual ? ' · 125,90€/an.' : ''}
            </div>
            {['Tout Basic, plus :', 'Blacklist d\u2019entreprises', 'Support prioritaire', 'Nouvelles sources en avant-premi\u00e8re'].map((f) => (
              <div key={f} style={{ fontSize: 12.5, color: 'var(--ae-text-muted)', padding: '6px 0', borderBottom: '0.5px solid var(--ae-surface-3)', display: 'flex', gap: 8 }}>
                <span style={{ color: 'var(--ae-primary)', fontWeight: 700 }}>✓</span> {f}
              </div>
            ))}
            <Link href={isLoggedIn ? '/upgrade' : '/auth/register'} style={{
              display: 'block', textAlign: 'center', marginTop: 20,
              padding: '10px 0', borderRadius: 9, fontSize: 13, fontWeight: 600,
              background: 'var(--ae-primary-bg)', color: 'white', textDecoration: 'none',
            }}>Démarrer l'essai gratuit</Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className={styles.faqSection}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <h2 style={{ fontSize: 30, fontWeight: 700, marginBottom: 36, letterSpacing: -0.5 }}>
            Questions fréquentes
          </h2>
          {FAQS.map((item, i) => (
            <div key={i} style={{ borderBottom: '0.5px solid var(--ae-border-strong)', paddingBottom: 4 }}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                style={{
                  width: '100%', display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', padding: '18px 0', background: 'none',
                  border: 'none', cursor: 'pointer', textAlign: 'left',
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--ae-text)' }}>{item.q}</span>
                <span style={{
                  fontSize: 20, color: 'var(--ae-primary)', fontWeight: 300,
                  transform: openFaq === i ? 'rotate(45deg)' : 'none',
                  transition: 'transform 0.2s', flexShrink: 0, marginLeft: 16,
                }}>+</span>
              </button>
              {openFaq === i && (
                <div style={{ fontSize: 14, color: 'var(--ae-text-muted)', lineHeight: 1.7, paddingBottom: 18 }}>
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* SOCIAL PROOF — STATS */}
      <section className={styles.sectionBeige} style={{ textAlign: 'center' }}>
        <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: 1.5, color: 'var(--ae-text-muted)', textTransform: 'uppercase', marginBottom: 24 }}>
          En chiffres
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, maxWidth: 640, margin: '0 auto 32px' }}>
          {[
            { value: '+1 500', label: 'offres détectées' },
            { value: '9', label: 'job boards surveillés' },
            { value: '30 min', label: 'fréquence de scan' },
            { value: '7 jours', label: "d'essai gratuit, sans CB" },
          ].map((s, i) => (
            <div key={i} style={{
              background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
              borderRadius: 12, padding: '20px 16px',
            }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--ae-primary)', marginBottom: 6 }}>{s.value}</div>
              <div style={{ fontSize: 12, color: 'var(--ae-text-muted)', lineHeight: 1.5 }}>{s.label}</div>
            </div>
          ))}
        </div>
        <Link href="/avis" style={{ fontSize: 13, color: 'var(--ae-primary)', textDecoration: 'none', fontWeight: 500 }}>
          Laisser un avis →
        </Link>
      </section>

      {/* SECTION PASSELEFILTRE */}
      <section style={{ background: 'var(--ae-bg)', padding: '56px 24px', textAlign: 'center', borderTop: '0.5px solid var(--ae-border)' }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: 1.5, color: 'var(--ae-text-muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            Allez plus loin
          </p>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--ae-text)', marginBottom: 12, letterSpacing: -0.4 }}>
            Trouvez en premier. Postulez avec un CV optimisé.
          </h2>
          <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', lineHeight: 1.7, marginBottom: 24 }}>
            Alertemploi vous donne la priorité sur les offres. <a href="https://www.passelefiltre.fr" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ae-primary)', textDecoration: 'none', fontWeight: 500 }}>PasseLeFiltre</a> analyse votre CV par rapport à une offre et détecte ce que le filtre ATS va bloquer — score, mots-clés manquants, sections à réécrire. Résultat en 2 min, 2,99€.
          </p>
          <a
            href="https://www.passelefiltre.fr/analyse"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-block',
              border: '1.5px solid var(--ae-primary)',
              color: 'var(--ae-primary)',
              fontSize: 14,
              fontWeight: 600,
              padding: '10px 24px',
              borderRadius: 9,
              textDecoration: 'none',
            }}
          >
            Analyser mon CV sur PasseLeFiltre →
          </a>
        </div>
      </section>

      {/* CTA FINAL */}
      <section style={{ background: 'var(--ae-primary-bg)', padding: '80px 48px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 32, fontWeight: 700, color: 'white', marginBottom: 14, letterSpacing: -0.5 }}>
          La prochaine offre qui vous correspond est peut-être déjà en ligne
        </h2>
        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.92)', marginBottom: 32 }}>
          Pendant que vous lisez ceci, des candidats postulent. Soyez dans les premiers.
        </p>
        <Link href={ctaHref} style={{
          display: 'inline-block', background: 'white', color: '#2563EB',
          fontSize: 16, fontWeight: 600, padding: '14px 36px',
          borderRadius: 10, textDecoration: 'none',
        }}>{isLoggedIn ? 'Accéder au dashboard' : "Démarrer l'essai gratuit"}</Link>
      </section>

      {/* FOOTER */}
      <footer className={styles.footer}>
        <Logo theme="dark" size="sm" />
        <div style={{ fontSize: 12, color: '#CBD5E1' }}>
          © 2026 Alertemploi —{' '}
          <a href="/legal" style={{ color: '#CBD5E1', textDecoration: 'none' }}>Mentions légales</a>
          {' · '}
          <a href="/cgv" style={{ color: '#CBD5E1', textDecoration: 'none' }}>CGV</a>
          {' · '}
          <a href="/privacy" style={{ color: '#CBD5E1', textDecoration: 'none' }}>Confidentialité</a>
          {' · '}
          <a href="https://www.passelefiltre.fr" target="_blank" rel="noopener noreferrer" style={{ color: '#CBD5E1', textDecoration: 'none' }}>PasseLeFiltre</a>
        </div>
      </footer>

    </div>
  );
}

