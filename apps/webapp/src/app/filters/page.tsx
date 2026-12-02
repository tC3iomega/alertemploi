export const dynamic = 'force-dynamic';

import { getKeywordFilters, getExperienceFilter } from '../actions';
import { FiltersClient } from './FiltersClient';

export default async function FiltersPage() {
  const [keywords, maxExperienceYears] = await Promise.all([
    getKeywordFilters(),
    getExperienceFilter(),
  ]);
  return <FiltersClient initialKeywords={keywords} initialMaxExperienceYears={maxExperienceYears} />;
}
