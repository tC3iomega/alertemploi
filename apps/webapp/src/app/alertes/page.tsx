import type { Metadata } from 'next';
import Link from 'next/link';

import { SITE_URL } from '../seo';
import { BOARDS } from './boards';
import { PageShell, Section } from './shell';

export const metadata: Metadata = {
  title: 'Alertes emploi par site 2026 : France Travail, Indeed, LinkedIn…',
  description:
    "Créez une alerte sur France Travail, Indeed, LinkedIn, l'APEC, HelloWork, Cadremploi, Welcome to the Jungle, Meteojob ou Google Jobs, et recevez les nouvelles offres par email.",
  keywords: [
    'alerte emploi France Travail',
    'alerte emploi LinkedIn',
    'alerte emploi Indeed',
    'alerte emploi APEC',
    'alerte emploi HelloWork',
    'alerte emploi Cadremploi',
    'alerte emploi Welcome to the Jungle',
  ],
  alternates: { canonical: '/alertes' },
  openGraph: {
    title: 'Alertes emploi par site 2026 — Alertemploi',
    description: 'Une alerte par recherche, sur les 9 principaux job boards français. Un seul email.',
    url: '/alertes',
  },
};

const jsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Alertes par site', item: `${SITE_URL}/alertes` },
    ],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Alertes emploi par site',
    itemListElement: BOARDS.map((board, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `Alerte emploi ${board.name}`,
      url: `${SITE_URL}/alertes/${board.slug}`,
    })),
  },
];

export default function AlertesHub() {
  return (
    <PageShell
      breadcrumb={[{ label: 'Accueil', href: '/' }, { label: 'Alertes par site' }]}
      title="Alertes emploi, site par site"
      intro="Vous cherchez déjà sur un ou plusieurs job boards. Alertemploi reprend exactement vos recherches, les relit toutes les 30 minutes et vous envoie un email dès qu'une nouvelle offre apparaît. Choisissez votre site pour voir la marche à suivre."
      jsonLd={jsonLd}
    >
      <Section title="Choisissez votre site">
        <div style={{ display: 'grid', gap: 12 }}>
          {BOARDS.map((board) => (
            <Link
              key={board.slug}
              href={`/alertes/${board.slug}`}
              style={{
                display: 'block',
                background: 'var(--ae-surface)',
                border: '0.5px solid var(--ae-border)',
                borderRadius: 10,
                padding: '14px 16px',
                textDecoration: 'none',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ae-text)' }}>
                Alerte emploi {board.name}
              </span>
              <span style={{ display: 'block', fontSize: 13, color: 'var(--ae-text-muted)', marginTop: 4 }}>
                {board.intro}
              </span>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="Pourquoi passer par Alertemploi ?">
        <p>
          La plupart de ces sites proposent déjà leurs propres alertes. L&apos;intérêt d&apos;Alertemploi apparaît dès
          que vous en surveillez plusieurs : au lieu de quatre comptes et quatre formats d&apos;email, vous recevez un
          seul message, avec les offres de toutes vos recherches, détectées dans l&apos;heure.
        </p>
        <p>
          Le plan Pro ajoute une blacklist d&apos;entreprises : les offres des sociétés que vous ne visez pas
          n&apos;arrivent jamais dans votre boîte. Voir les <Link href="/upgrade">tarifs</Link>.
        </p>
        <p>
          Voir aussi les <Link href="/metiers">conseils par métier</Link> et le{' '}
          <Link href="/comparatif">comparatif avec les alertes natives</Link>.
        </p>
      </Section>
    </PageShell>
  );
}
