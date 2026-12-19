/**
 * Contenu éditorial croisé métier × ville, pour que chaque page /metiers/<métier>/<ville>
 * porte un texte réellement différent des autres (Google déclasse les pages dont seul le
 * nom change). Les affirmations restent volontairement qualitatives : pas de chiffres
 * d'offres inventés.
 */
import type { City } from './cities';
import type { Job } from './jobs';

export type SectorTag =
  | 'numerique'
  | 'finance'
  | 'sante'
  | 'commerce'
  | 'industrie'
  | 'aeronautique'
  | 'logistique'
  | 'tourisme'
  | 'agro'
  | 'juridique'
  | 'institutions';

const SECTOR_LABELS: Record<SectorTag, string> = {
  numerique: 'le numérique',
  finance: 'la banque-assurance',
  sante: 'la santé',
  commerce: 'la distribution',
  industrie: 'l’industrie',
  aeronautique: 'l’aéronautique',
  logistique: 'la logistique',
  tourisme: 'le tourisme',
  agro: 'l’agroalimentaire',
  juridique: 'le conseil juridique',
  institutions: 'les institutions publiques',
};

/** Secteurs réellement porteurs dans chaque bassin d'emploi. */
const CITY_SECTORS: Record<string, SectorTag[]> = {
  paris: ['numerique', 'finance', 'sante', 'commerce', 'juridique', 'tourisme', 'institutions'],
  lyon: ['sante', 'industrie', 'numerique', 'logistique', 'commerce'],
  marseille: ['logistique', 'tourisme', 'sante', 'industrie'],
  toulouse: ['aeronautique', 'numerique', 'sante', 'industrie'],
  bordeaux: ['agro', 'aeronautique', 'numerique', 'sante', 'tourisme', 'commerce'],
  nantes: ['numerique', 'industrie', 'logistique', 'sante', 'commerce'],
  lille: ['commerce', 'logistique', 'numerique', 'sante', 'agro'],
  nice: ['tourisme', 'numerique', 'sante', 'commerce'],
  strasbourg: ['institutions', 'industrie', 'sante', 'juridique', 'logistique'],
  montpellier: ['sante', 'numerique', 'agro', 'tourisme'],
};

/** Secteurs qui recrutent habituellement chaque métier. */
const JOB_SECTORS: Record<string, SectorTag[]> = {
  developpeur: ['numerique', 'finance', 'aeronautique', 'industrie'],
  infirmier: ['sante'],
  commercial: ['commerce', 'industrie', 'numerique', 'finance', 'agro', 'tourisme'],
  comptable: ['finance', 'commerce', 'industrie', 'logistique', 'agro', 'juridique'],
  'aide-soignant': ['sante'],
  rh: ['industrie', 'commerce', 'sante', 'numerique', 'logistique'],
  juriste: ['juridique', 'finance', 'institutions', 'industrie'],
  marketing: ['commerce', 'numerique', 'tourisme', 'agro'],
  'chef-de-projet': ['numerique', 'industrie', 'aeronautique', 'finance', 'institutions'],
  data: ['numerique', 'finance', 'sante', 'commerce', 'aeronautique'],
  logisticien: ['logistique', 'commerce', 'industrie', 'agro', 'aeronautique'],
  'assistant-direction': ['finance', 'juridique', 'institutions', 'sante', 'industrie', 'commerce'],
  ingenieur: ['industrie', 'aeronautique', 'numerique', 'agro', 'logistique'],
};

/** Intitulés proches à surveiller en plus du nom principal du métier. */
export const RELATED_TITLES: Record<string, string[]> = {
  developpeur: ['ingénieur logiciel', 'software engineer', 'développeur full stack', 'développeur backend', 'développeur front-end'],
  infirmier: ['infirmier diplômé d’État (IDE)', 'infirmier de nuit', 'infirmier en soins généraux', 'infirmier coordinateur', 'infirmier puériculteur'],
  commercial: ['responsable commercial', 'business developer', 'attaché commercial', 'ingénieur d’affaires', 'chargé de clientèle'],
  comptable: ['assistant comptable', 'comptable général', 'comptable fournisseurs', 'collaborateur comptable', 'chef comptable'],
  'aide-soignant': ['aide-soignant en EHPAD', 'aide-soignant de nuit', 'auxiliaire de soins', 'aide médico-psychologique', 'aide-soignant en milieu hospitalier'],
  rh: ['chargé de recrutement', 'gestionnaire de paie', 'responsable RH', 'assistant RH', 'talent acquisition'],
  juriste: ['juriste d’entreprise', 'juriste en droit social', 'juriste contrats', 'juriste conformité', 'paralegal'],
  marketing: ['chargé de marketing digital', 'responsable communication', 'growth marketer', 'community manager', 'chef de produit'],
  'chef-de-projet': ['chef de projet digital', 'chef de projet IT', 'project manager', 'responsable de projet', 'product owner'],
  data: ['data scientist', 'analyste BI', 'data engineer', 'analyste de données', 'business analyst'],
  logisticien: ['responsable logistique', 'gestionnaire de stocks', 'responsable d’entrepôt', 'agent de planification', 'supply chain manager'],
  'assistant-direction': ['assistant de direction', 'assistante de direction bilingue', 'office manager', 'secrétaire de direction', 'assistant exécutif'],
  ingenieur: ['ingénieur études', 'ingénieur méthodes', 'ingénieur qualité', 'ingénieur de production', 'ingénieur R&D'],
};

/** « de » ou « d’ » devant le nom du métier. */
function de(name: string): string {
  return /^[aeiouyéèêh]/i.test(name) ? `d’${name}` : `de ${name}`;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}

/** Secteurs à la fois porteurs dans la ville et employeurs habituels du métier. */
export function matchingSectors(job: Job, city: City): SectorTag[] {
  const citySectors = CITY_SECTORS[city.slug] ?? [];
  const jobSectors = JOB_SECTORS[job.slug] ?? [];
  return citySectors.filter((s) => jobSectors.includes(s));
}

export function relatedTitles(job: Job): string[] {
  return RELATED_TITLES[job.slug] ?? [];
}

/** Paragraphe propre au couple métier × ville. */
export function marketParagraph(job: Job, city: City): string {
  const citySectors = CITY_SECTORS[city.slug] ?? [];
  const matches = matchingSectors(job, city);

  const cityPart = citySectors.length
    ? `Le bassin d’emploi de ${city.name} s’appuie surtout sur ${joinList(citySectors.slice(0, 4).map((s) => SECTOR_LABELS[s]))}.`
    : '';

  if (matches.length === 0) {
    return `${cityPart} Pour un poste ${de(job.name)}, les offres sont plus dispersées : une alerte large sur ${city.name} et sa région (${city.region}) évite de passer à côté d’une publication isolée.`.trim();
  }
  if (matches.length === 1) {
    return `${cityPart} Pour un poste ${de(job.name)}, c’est ${SECTOR_LABELS[matches[0]]} qui recrute le plus à ${city.name} : surveillez-la en priorité.`.trim();
  }
  return `${cityPart} Pour un poste ${de(job.name)}, les employeurs se trouvent surtout dans ${joinList(matches.map((s) => SECTOR_LABELS[s]))}. Une alerte par secteur d’intérêt permet de ne recevoir que les offres qui vous concernent.`.trim();
}

/** Questions fréquentes spécifiques à la page métier × ville. */
export function cityFaq(job: Job, city: City): { question: string; answer: string }[] {
  const matches = matchingSectors(job, city);
  const sectorAnswer = matches.length
    ? `À ${city.name}, ${joinList(matches.map((s) => SECTOR_LABELS[s]))} concentre${matches.length > 1 ? 'nt' : ''} l’essentiel des recrutements ${de(job.name)}. Créez une alerte dédiée pour chacun de ces secteurs si vous les visez.`
    : `À ${city.name}, les recrutements ${de(job.name)} sont répartis entre plusieurs secteurs. Une alerte large sur la ville et la région ${city.region} vous évite de manquer une offre isolée.`;

  return [
    {
      question: `Quels secteurs recrutent pour un poste ${de(job.name)} à ${city.name} ?`,
      answer: sectorAnswer,
    },
    {
      question: `Comment créer une alerte ${job.name} limitée à ${city.name} ?`,
      answer: `Indiquez simplement « ${job.name} » comme métier et « ${city.name} » comme ville : Alertemploi crée l’alerte sur France Travail, Indeed et LinkedIn en une étape, sans copier d’adresse. Vous recevez ensuite un email dès qu’une nouvelle offre est publiée.`,
    },
  ];
}

/** Question « comment créer une alerte » pour les pages métier (hors ville). */
export function jobHowToFaq(job: Job): { question: string; answer: string } {
  return {
    question: `Comment créer une alerte ${job.name} ?`,
    answer: `Saisissez « ${job.name} » (et une ville si vous le souhaitez), choisissez les sites à surveiller parmi France Travail, Indeed et LinkedIn : l’alerte est créée en une étape, sans copier d’adresse. Pour les autres sites (Welcome to the Jungle, APEC, HelloWork), vous pouvez coller l’adresse de votre recherche.`,
  };
}
