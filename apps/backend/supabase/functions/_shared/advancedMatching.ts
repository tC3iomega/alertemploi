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
    return { newStatus: 'new' };
  }

  // exclude jobs from specific companies if it fully matches the entire company name
  if (isExcludedCompany({ companyName: job.companyName, advancedMatching })) {
    logger.info(`job excluded due to company name: ${job.companyName}`);
    return {
      newStatus: 'excluded_by_advanced_matching',
      excludeReason: `${job.companyName} is blacklisted.`,
    };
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
 * Load a user's excluded keywords from their profile.
 * Available to all users (not Pro-gated).
 */
export async function loadKeywordFilters({
  supabaseAdminClient,
  userId,
}: {
  supabaseAdminClient: SupabaseClient<DbSchema, 'public'>;
  userId: string;
}): Promise<string[]> {
  const { data, error } = await supabaseAdminClient
    .from('profiles')
    .select('excluded_keywords')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as any)?.excluded_keywords ?? [];
}

/**
 * Status (and exclusion reason) a freshly scanned job should be inserted with.
 */
export function getInitialJobStatus<S extends JobStatus>({
  companyName,
  title,
  blacklist,
  keywordFilters = [],
  defaultStatus,
}: {
  companyName: string;
  title?: string;
  blacklist: Set<string>;
  keywordFilters?: string[];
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
  return { status: defaultStatus };
}
