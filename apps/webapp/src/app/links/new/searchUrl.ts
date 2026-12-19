// Génère l'URL de recherche d'un job board à partir de critères simples
// (mots-clés, ville, contrat). Les paramètres générés sont ceux que lisent
// les scrapers côté backend (voir `fetchLinkContent.ts` et `parsers/francetravail.ts`).

export type GuidedProvider = 'francetravail' | 'indeed' | 'linkedin';

export type ContractType = '' | 'CDI' | 'CDD' | 'MIS';

export type City = {
  nom: string;
  /** Code INSEE de la commune (utilisé par France Travail). */
  code: string;
  /** Code du département (utilisé pour les villes à arrondissements). */
  codeDepartement: string;
};

export const GUIDED_SITES: { provider: GuidedProvider; label: string; hint: string }[] = [
  { provider: 'francetravail', label: 'France Travail', hint: 'Offres officielles, très complet' },
  { provider: 'indeed', label: 'Indeed', hint: 'Le plus grand volume d’offres' },
  { provider: 'linkedin', label: 'LinkedIn', hint: 'Cadres et grandes entreprises' },
];

export const CONTRACT_LABELS: Record<Exclude<ContractType, ''>, string> = {
  CDI: 'CDI',
  CDD: 'CDD',
  MIS: 'Intérim',
};

// Paris, Lyon, Marseille : l'API France Travail attend les arrondissements,
// on surveille donc tout le département.
const CITIES_WITH_DISTRICTS = new Set(['75056', '69123', '13055']);

export function buildSearchUrl(
  provider: GuidedProvider,
  { keywords, city, contract }: { keywords: string; city: City | null; contract: ContractType },
): string {
  const q = keywords.trim();

  if (provider === 'francetravail') {
    const url = new URL('https://candidat.francetravail.fr/offres/recherche');
    url.searchParams.set('motsCles', q);
    if (city) {
      url.searchParams.set(
        'lieux',
        CITIES_WITH_DISTRICTS.has(city.code) ? `${city.codeDepartement}D` : city.code,
      );
    }
    if (contract) url.searchParams.set('typeContrat', contract);
    return url.toString();
  }

  // Indeed et LinkedIn n'ont pas de filtre contrat fiable via JobSpy : on l'ajoute aux mots-clés.
  const contractWord = contract === 'MIS' ? 'intérim' : contract;
  const searchTerm = contractWord ? `${q} ${contractWord}` : q;
  const location = city?.nom ?? 'France';

  if (provider === 'indeed') {
    const url = new URL('https://fr.indeed.com/jobs');
    url.searchParams.set('q', searchTerm);
    url.searchParams.set('l', location);
    return url.toString();
  }

  const url = new URL('https://www.linkedin.com/jobs/search/');
  url.searchParams.set('keywords', searchTerm);
  url.searchParams.set('location', location);
  return url.toString();
}

export function buildTitle(
  providerLabel: string,
  { keywords, city, contract }: { keywords: string; city: City | null; contract: ContractType },
): string {
  const parts = [keywords.trim(), city?.nom, contract ? CONTRACT_LABELS[contract] : null].filter(Boolean);
  return `${parts.join(' · ')} (${providerLabel})`;
}
