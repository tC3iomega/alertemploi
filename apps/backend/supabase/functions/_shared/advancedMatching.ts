import { AdvancedMatchingConfig, DbSchema, Job, JobStatus } from '@alertemploi/core';
import { SupabaseClient } from '@supabase/supabasefork';

import { ILogger } from './logger.ts';
import { checkUserSubscription } from './subscription.ts';

/**
 * Apply all the advanced matching rules to the given job and
 * determine if it should be excluded from the user's feed.
 *
 * Only the company blacklist is applied: the AI exclusion filter (`chatgpt_prompt`)
 * was removed since no LLM provider is configured for this deployment.
 */
export async function applyAdvancedMatchingFilters({
  logger,
  supabaseClient,
  supabaseAdminClient,
  job,
}: {
  logger: ILogger;
  supabaseClient: SupabaseClient<DbSchema, 'public'>;
  supabaseAdminClient: SupabaseClient<DbSchema, 'public'>;
  job: Job;
}): Promise<{ newStatus: JobStatus; excludeReason?: string }> {
  logger.info(`applying advanced matching filters to job ${job.id} ...`);
  // check if the user has advanced matching enabled
  const { hasAdvancedMatching } = await checkUserSubscription({
    supabaseAdminClient,
    userId: job.user_id,
  });
  if (!hasAdvancedMatching) {
    logger.info('user does not have advanced matching enabled');
    return { newStatus: 'new' };
  }

  // load the advanced matching config for this user
  const { data: advancedMatchingArr, error: getAdvancedMatchingErr } = await supabaseClient
    .from('advanced_matching')
    .select('*')
    .eq('user_id', job.user_id);
  if (getAdvancedMatchingErr) {
    throw getAdvancedMatchingErr;
  }
  const advancedMatching: AdvancedMatchingConfig = advancedMatchingArr?.[0];
  if (!advancedMatching) {
    logger.info(`advanced matching config not found for user ${job.user_id}`);
  } else if (isExcludedCompany({ companyName: job.companyName, advancedMatching })) {
    logger.info(`job excluded due to company name: ${job.companyName}`);
    return {
      newStatus: 'excluded_by_advanced_matching',
      excludeReason: `${job.companyName} is blacklisted.`,
    };
  }

  // check experience filter (available to all users, stored in profiles)
  if (job.description) {
    const { maxExperienceYears } = await loadProfileFilters({ supabaseAdminClient, userId: job.user_id });
    if (maxExperienceYears != null) {
      const required = extractRequiredYears(job.description);
      if (required !== null && required > maxExperienceYears) {
        logger.info(`job excluded due to experience requirement: ${required} ans > ${maxExperienceYears} ans`);
        return {
          newStatus: 'excluded_by_advanced_matching',
          excludeReason: `Expérience requise : ${required} ans (votre limite : ${maxExperienceYears} an${maxExperienceYears > 1 ? 's' : ''})`,
        };
      }
    }
  }

  logger.info('job passed all advanced matching filters');
  return { newStatus: 'new' };
}

/**
 * Check if the company name is excluded by the advanced matching filters.
 */
export function isExcludedCompany({
  companyName,
  advancedMatching,
}: {
  companyName: string;
  advancedMatching: AdvancedMatchingConfig;
}): boolean {
  return new Set(advancedMatching.blacklisted_companies.map(normalizeCompanyName)).has(
    normalizeCompanyName(companyName),
  );
}

function normalizeCompanyName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Load a user's company blacklist, for filtering jobs right when a scan inserts them.
 * Returns an empty blacklist when the user isn't on an active Pro subscription.
 */
export async function loadCompanyBlacklist({
  supabaseAdminClient,
  userId,
}: {
  supabaseAdminClient: SupabaseClient<DbSchema, 'public'>;
  userId: string;
}): Promise<Set<string>> {
  const { hasAdvancedMatching } = await checkUserSubscription({ supabaseAdminClient, userId });
  if (!hasAdvancedMatching) return new Set();

  const { data, error } = await supabaseAdminClient
    .from('advanced_matching')
    .select('blacklisted_companies')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;

  return new Set((data?.blacklisted_companies ?? []).map(normalizeCompanyName));
}

/**
 * Load a user's profile-based filters (keywords + max experience years).
 * Available to all users (not Pro-gated).
 */
export async function loadProfileFilters({
  supabaseAdminClient,
  userId,
}: {
  supabaseAdminClient: SupabaseClient<DbSchema, 'public'>;
  userId: string;
}): Promise<{ keywords: string[]; maxExperienceYears: number | null }> {
  const { data, error } = await supabaseAdminClient
    .from('profiles')
    .select('excluded_keywords, max_experience_years')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return {
    keywords: (data as any)?.excluded_keywords ?? [],
    maxExperienceYears: (data as any)?.max_experience_years ?? null,
  };
}

/** @deprecated Use loadProfileFilters instead */
export async function loadKeywordFilters({
  supabaseAdminClient,
  userId,
}: {
  supabaseAdminClient: SupabaseClient<DbSchema, 'public'>;
  userId: string;
}): Promise<string[]> {
  const { keywords } = await loadProfileFilters({ supabaseAdminClient, userId });
  return keywords;
}

/**
 * Extract the highest number of years of experience mentioned in a text.
 * Returns null if no experience requirement is found.
 */
export function extractRequiredYears(text: string): number | null {
  const patterns = [
    /(\d+)\s*\+?\s*ans?\s+(?:d['']|de\s+)?expérience/i,
    /expérience\s+(?:de\s+)?(\d+)\s*\+?\s*ans?/i,
    /minimum\s+(\d+)\s*\+?\s*ans?/i,
    /au\s+moins\s+(\d+)\s*\+?\s*ans?/i,
    /(\d+)\s*\+\s*ans?\b/i,
    /(\d+)\s*years?\s+(?:of\s+)?experience/i,
    /experience\s+of\s+(\d+)\s*\+?\s*years?/i,
    /minimum\s+(\d+)\s*\+?\s*years?/i,
    /at\s+least\s+(\d+)\s*\+?\s*years?/i,
  ];
  let max = 0;
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return max > 0 ? max : null;
}

/**
 * Status (and exclusion reason) a freshly scanned job should be inserted with.
 */
export function getInitialJobStatus<S extends JobStatus>({
  companyName,
  title,
  description,
  blacklist,
  keywordFilters = [],
  maxExperienceYears = null,
  defaultStatus,
}: {
  companyName: string;
  title?: string;
  description?: string;
  blacklist: Set<string>;
  keywordFilters?: string[];
  maxExperienceYears?: number | null;
  defaultStatus: S;
}): { status: S | 'excluded_by_advanced_matching'; exclude_reason?: string } {
  if (blacklist.has(normalizeCompanyName(companyName))) {
    return { status: 'excluded_by_advanced_matching', exclude_reason: `${companyName} est dans votre blacklist.` };
  }
  if (title && keywordFilters.length > 0) {
    const lower = title.toLowerCase();
    const matched = keywordFilters.find((kw) => lower.includes(kw.toLowerCase()));
    if (matched) {
      return { status: 'excluded_by_advanced_matching', exclude_reason: `Mot-clé filtré : "${matched}"` };
    }
  }
  if (description && maxExperienceYears != null) {
    const required = extractRequiredYears(description);
    if (required !== null && required > maxExperienceYears) {
      return {
        status: 'excluded_by_advanced_matching',
        exclude_reason: `Expérience requise : ${required} ans (votre limite : ${maxExperienceYears} an${maxExperienceYears > 1 ? 's' : ''})`,
      };
    }
  }
  return { status: defaultStatus };
}
