import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PageShell, Section } from '../../alertes/shell';
import { SITE_URL, truncateDescription } from '../../seo';
import { CITIES } from '../cities';
import { JOBS, getJob } from '../jobs';
import { jobHowToFaq, relatedTitles } from '../market';

export function generateStaticParams() {
  return JOBS.map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const job = getJob(slug);
  if (!job) return {};
  // "2026" + verbe d'action : keyword au début, signal GEO, secondaire mot-clé "recevoir".
  const title = `Alerte emploi ${job.searchTerm} 2026 : recevoir les nouvelles offres par email`;
  return {
    title,
    description: truncateDescription(job.intro),
    alternates: { canonical: `/metiers/${job.slug}` },
    openGraph: { title, description: job.intro, url: `/metiers/${job.slug}` },
  };
}

export default async function JobPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const job = getJob(slug);
  if (!job) notFound();

  const siblings = JOBS.filter((j) => j.slug !== job.slug).slice(0, 3);
  const titles = relatedTitles(job);
  const faq = [jobHowToFaq(job), ...job.faq];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Alertes par métier', item: `${SITE_URL}/metiers` },
        { '@type': 'ListItem', position: 3, name: job.name, item: `${SITE_URL}/metiers/${job.slug}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    },
  ];

  return (
    <PageShell
      breadcrumb={[
        { label: 'Accueil', href: '/' },
        { label: 'Alertes par métier', href: '/metiers' },
        { label: job.name },
      ]}
      title={`Alerte emploi ${job.searchTerm} : recevez les nouvelles offres par email`}
      intro={job.intro}
      jsonLd={jsonLd}
    >
      <Section title={`Les sites qui comptent pour un poste de ${job.name}`}>
        <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {job.boards.map((board) => (
            <li key={board.slug}>
              <Link href={`/alertes/${board.slug}`}>{board.name}</Link> — {board.why}.
            </li>
          ))}
        </ul>
        <p style={{ marginTop: 12 }}>
          France Travail, Indeed et LinkedIn se configurent directement dans Alertemploi : vous saisissez le métier et la
          ville, nous créons l&apos;alerte. Pour les autres sites, chaque page explique comment récupérer l&apos;adresse de
          votre recherche.
        </p>
      </Section>

      {titles.length > 0 && (
        <Section title={`Les intitulés à surveiller en plus de « ${job.name} »`}>
          <p>
            Les recruteurs n&apos;emploient pas tous le même titre pour un poste de {job.name}. Pour ne rien manquer,
            créez une alerte pour chacun de ces intitulés proches :
          </p>
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            {titles.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p style={{ marginTop: 12 }}>
            Le nombre d&apos;alertes n&apos;est pas limité : chaque variante est relue toutes les 30 minutes au même titre
            que votre recherche principale.
          </p>
        </Section>
      )}

      <Section title="Régler votre recherche avant de créer l'alerte">
        <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {job.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Section>

      <Section title="Ce que fait Alertemploi ensuite">
        <p>
          Vos recherches sont relues <strong>toutes les 30 minutes</strong>, jour et nuit. Dès qu&apos;une offre jamais
          vue apparaît, elle part dans un email avec le titre, l&apos;entreprise, le lieu et un lien direct. Rien à
          surveiller à la main, rien à rafraîchir.
        </p>
        <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Link
            href="/auth/register"
            style={{
              display: 'inline-block',
              background: 'var(--ae-primary-bg)',
              color: 'white',
              fontSize: 14,
              fontWeight: 600,
              padding: '10px 22px',
              borderRadius: 8,
              textDecoration: 'none',
            }}
          >
            Créer mon alerte {job.name}
          </Link>
          <span style={{ fontSize: 13, color: 'var(--ae-text-subtle)' }}>Essai gratuit 7 jours · sans CB</span>
        </div>
      </Section>

      <Section title="Questions fréquentes">
        {faq.map((item) => (
          <div key={item.question} style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{item.question}</h3>
            <p style={{ margin: 0 }}>{item.answer}</p>
          </div>
        ))}
      </Section>

      <Section title={`${job.name[0].toUpperCase() + job.name.slice(1)} par ville`}>
        <p>
          {CITIES.slice(0, 6).map((city, i) => (
            <span key={city.slug}>
              {i > 0 && ' · '}
              <Link href={`/metiers/${job.slug}/${city.slug}`}>
                {i === 0
                  ? `Alerte ${job.name} ${city.name}`
                  : i === 1
                    ? `Offres ${job.name} à ${city.name}`
                    : `${job.name[0].toUpperCase() + job.name.slice(1)} ${city.name}`}
              </Link>
            </span>
          ))}
        </p>
      </Section>

      <Section title="Autres métiers">
        <p>
          {siblings.map((sibling, i) => (
            <span key={sibling.slug}>
              {i > 0 && ' · '}
              <Link href={`/metiers/${sibling.slug}`}>
                {i === 0
                  ? `Alerte emploi ${sibling.name}`
                  : i === 1
                    ? `Offres ${sibling.name} par email`
                    : `Créer une alerte ${sibling.name}`}
              </Link>
            </span>
          ))}
        </p>
        <p style={{ marginTop: 10 }}>
          <Link href="/metiers">Tous les métiers surveillés</Link>
          {' · '}
          <Link href="/comparatif">Meilleure alerte emploi 2026</Link>
        </p>
      </Section>
    </PageShell>
  );
}
