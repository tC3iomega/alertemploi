export const dynamic = 'force-dynamic';

import { getKeywordFilters } from '../actions';
import { FiltersClient } from './FiltersClient';

export default async function FiltersPage() {
  const keywords = await getKeywordFilters();
  return <FiltersClient initialKeywords={keywords} />;
}
