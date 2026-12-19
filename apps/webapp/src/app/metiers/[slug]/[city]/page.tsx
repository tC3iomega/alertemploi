import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PageShell, Section } from '../../../alertes/shell';
import { SITE_URL, truncateDescription } from '../../../seo';
import { JOBS, getJob } from '../../jobs';
import { CITIES, getCity } from '../../cities';
import { cityFaq, marketParagraph, relatedTitles } from '../../market';

export function generateStaticParams() {
  return JOBS.flatMap((job) => CITIES.map((city) => ({ slug: job.slug, city: city.slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; city: string }>;
}): Promise<Metadata> {
  const { slug, city: citySlug } = await params;
  const job = getJob(slug);
  const city = getCity(citySlug);
  if (!job || !city) return {};

  const title = `Alerte emploi ${job.searchTerm} ${city.name} 2026 : recevoir les offres par email`;
  const description = truncateDescription(
    `Recevez les nouvelles offres de ${job.name} à ${city.name} dès leur publication sur France Travail, LinkedIn, Indeed et les autres job boards. Scan toutes les 30 minutes. Essai gratuit 7 jours.`,
  );
  return {
    title,
    description,
    alternates: { canonical: `/metiers/${job.slug}/${city.slug}` },
    openGraph: { title, description, url: `/metiers/${job.slug}/${city.slug}` },
  };
}

export default async function JobCityPage({
  params,
}: {
  params: Promise<{ slug: string; city: string }>;
}) {
  const { slug, city: citySlug } = await params;
  const job = getJob(slug);
  const city = getCity(citySlug);
  if (!job || !city) notFound();

  const otherCities = CITIES.filter((c) => c.slug !== city.slug);
  const siblings = JOBS.filter((j) => j.slug !== job.slug).slice(0, 3);
  const titles = relatedTitles(job);
  const faq = [...cityFaq(job, city), ...job.faq];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Alertes par métier', item: `${SITE_URL}/metiers` },
        { '@type': 'ListItem', position: 3, name: job.name, item: `${SITE_URL}/metiers/${job.slug}` },
        { '@type': 'ListItem', position: 4, name: city.name, item: `${SITE_URL}/metiers/${job.slug}/${city.slug}` },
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
        { label: job.name, href: `/metiers/${job.slug}` },
        { label: city.name },
      ]}
      title={`Alerte emploi ${job.searchTerm} à ${city.name} : recevez les nouvelles offres par email`}
      intro={`${job.intro} ${city.context}`}
      jsonLd={jsonLd}
    >
      <Section title={`Les sites qui comptent pour un poste de ${job.name} à ${city.name}`}>
        <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {job.boards.map((board) => (
            <li key={board.slug}>
              <Link href={`/alertes/${board.slug}`}>{board.name}</Link> — {board.why}.
            </li>
          ))}
        </ul>
        <p style={{ marginTop: 12 }}>
          France Travail, Indeed et LinkedIn se configurent directement dans Alertemploi : vous saisissez le métier et
          {' '}{city.name}, nous créons l&apos;alerte. Pour les autres sites, chaque page explique comment récupérer
          l&apos;adresse d&apos;une recherche filtrée sur {city.name}.
        </p>
      </Section>

      <Section title={`Spécificités du marché à ${city.name}`}>
        <p>{marketParagraph(job, city)}</p>
        <p style={{ marginTop: 12 }}>{city.tip}</p>
        <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {job.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Section>

      {titles.length > 0 && (
        <Section title={`Intitulés à surveiller à ${city.name}`}>
          <p>
            Selon l&apos;employeur, un poste de {job.name} à {city.name} peut être publié sous : {titles.join(', ')}.
            Une alerte par intitulé évite de passer à côté d&apos;une offre rédigée autrement.
          </p>
        </Section>
      )}

      <Section title="Ce que fait Alertemploi ensuite">
        <p>
          Vos recherches sont relues <strong>toutes les 30 minutes</strong>, jour et nuit. Dès qu&apos;une offre jamais
          vue apparaît à {city.name} ou dans la région {city.region}, elle part dans un email avec le titre,
          l&apos;entreprise, le lieu et un lien direct. Rien à surveiller à la main, rien à rafraîchir.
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
            Créer mon alerte {job.name} à {city.name}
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

      <Section title={`${job.name[0].toUpperCase() + job.name.slice(1)} dans d'autres villes`}>
        <p>
          {otherCities.slice(0, 6).map((c, i) => (
            <span key={c.slug}>
              {i > 0 && ' · '}
              <Link href={`/metiers/${job.slug}/${c.slug}`}>
                {i === 0
                  ? `Alerte ${job.name} ${c.name}`
                  : i === 1
                    ? `Offres ${job.name} à ${c.name}`
                    : `${job.name[0].toUpperCase() + job.name.slice(1)} ${c.name}`}
              </Link>
            </span>
          ))}
        </p>
        <p style={{ marginTop: 10 }}>
          <Link href={`/metiers/${job.slug}`}>Toutes les offres {job.name} en France</Link>
          {' · '}
          <Link href="/metiers">Tous les métiers surveillés</Link>
        </p>
      </Section>

      <Section title={`Autres métiers à ${city.name}`}>
        <p>
          {siblings.map((sibling, i) => (
            <span key={sibling.slug}>
              {i > 0 && ' · '}
              <Link href={`/metiers/${sibling.slug}/${city.slug}`}>
                {i === 0
                  ? `Alerte emploi ${sibling.name} ${city.name}`
                  : i === 1
                    ? `Offres ${sibling.name} à ${city.name}`
                    : `Créer une alerte ${sibling.name}`}
              </Link>
            </span>
          ))}
        </p>
      </Section>
    </PageShell>
  );
}
