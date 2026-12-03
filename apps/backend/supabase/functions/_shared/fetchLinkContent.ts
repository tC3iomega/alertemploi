import { JobSite, Link } from '@alertemploi/core';

import { AlertemploiBackendEnv } from './env.ts';
import { ILogger } from './logger.ts';
import { ParsedJob } from './parsers/parserTypes.ts';
import { assertUrlIsPubliclyReachable } from './urlSafety.ts';

export type FetchLinkContentResult =
  | { jobs: ParsedJob[]; html?: undefined }
  | { html: string; jobs?: undefined };

/**
 * Fetches whatever content is needed to parse a link's jobs list, using the same
 * strategy per provider that both scan-urls (client-supplied html) and cron-scan
 * (no client, always needs to fetch itself) must share:
 *  - LinkedIn/Indeed: scraped via the JobSpy worker, which returns jobs directly.
 *  - HelloWork/WTTJ/Cadremploi: rendered via Browserless (or a direct fetch fallback)
 *    when no html was already supplied. Custom job sites are not fetched: they need AI
 *    parsing, which is disabled (see `hasCustomJobsParsing` in subscription.ts).
 *  - Everything else (France Travail, APEC, ...): returns `existingHtml` as-is, since
 *    those parsers either don't need html or fetch their own data internally.
 */
export async function fetchLinkContent({
  link,
  site,
  existingHtml,
  env,
  logger,
}: {
  link: Link;
  site: JobSite;
  existingHtml?: string;
  env: AlertemploiBackendEnv;
  logger: ILogger;
}): Promise<FetchLinkContentResult> {
  const needsJobSpy = ['linkedin', 'indeed', 'google'].includes(site.provider ?? '');
  if (needsJobSpy && env.jobspyWorkerUrl && env.jobspyWorkerSecret) {
    logger.info(`fetching via JobSpy worker: ${link.url}`);
    const siteProvider = site.provider ?? 'indeed';
    const urlParams = new URL(link.url);
    const searchTerm = urlParams.searchParams.get('q') || urlParams.searchParams.get('keywords') || 'emploi';
    // LinkedIn uses numeric geoId codes instead of a text location param
    const LINKEDIN_GEO_IDS: Record<string, string> = {
      '105015875': 'France',
      '90009659': 'Île-de-France',
      '104246759': 'Paris',
      '107299491': 'Lyon',
      '106163908': 'Marseille',
      '107938515': 'Bordeaux',
      '106533889': 'Lille',
      '107785929': 'Nantes',
      '107654260': 'Toulouse',
      '107654578': 'Strasbourg',
    };
    const geoId = urlParams.searchParams.get('geoId');
    const location = urlParams.searchParams.get('l')
      || urlParams.searchParams.get('location')
      || (geoId ? LINKEDIN_GEO_IDS[geoId] : undefined)
      || 'France';
    const response = await fetch(`${env.jobspyWorkerUrl}/scrape`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.jobspyWorkerSecret}`,
      },
      body: JSON.stringify({ url: link.url, site: siteProvider, search_term: searchTerm, location, results_wanted: 25 }),
    });
    const data = await response.json();
    logger.info(`JobSpy returned ${data.jobs?.length ?? 0} jobs`);
    const jobs: ParsedJob[] = (data.jobs ?? []).map((j: any) => ({
      siteId: site.id,
      externalId: j.externalId,
      externalUrl: j.externalUrl,
      title: j.title,
      companyName: j.companyName || 'N/A',
      location: j.location,
      jobType: j.jobType !== 'nan' && j.jobType !== 'None' ? j.jobType : undefined,
      description: j.description,
      salary: j.salary || undefined,
      tags: [],
      labels: [],
      link_id: link.id,
    }));
    return { jobs };
  }

  const needsBrowser = ['hellowork', 'wttj', 'cadremploi', 'meteojob'].includes(site.provider ?? '');
  let htmlContent = existingHtml ?? '';
  if ((!htmlContent || htmlContent.trim().length === 0) && needsBrowser) {
    // Re-validated right before the actual fetch (not just at link-creation time in
    // create-link), since a custom-provider hostname could have been repointed at a
    // private/internal address via DNS after the link was first created.
    await assertUrlIsPubliclyReachable(link.url);

    const browserlessApiKey = env.browserlessApiKey;
    if (browserlessApiKey) {
      logger.info(`fetching via Browserless: ${link.url}`);
      const isWTTJ = site.provider === 'wttj';
      // WTTJ loads jobs client-side via Algolia; waitForSelector fails if Algolia hasn't
      // responded yet, causing Browserless to return a JSON error instead of HTML.
      // bestAttempt:true returns the page as-is on timeout instead of an error response.
      const browserlessBody = isWTTJ
        ? {
            url: link.url,
            waitForTimeout: 8000,
            bestAttempt: true,
          }
        : { url: link.url, waitForTimeout: 3000 };
      const response = await fetch(`https://production-sfo.browserless.io/content?token=${browserlessApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(browserlessBody),
      });
      htmlContent = await response.text();
      logger.info(`fetched ${htmlContent.length} bytes via Browserless`);
    } else {
      logger.info(`fetching URL directly: ${link.url}`);
      const response = await fetch(link.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        },
      });
      htmlContent = await response.text();
      logger.info(`fetched ${htmlContent.length} bytes directly`);
    }
  }

  return { html: htmlContent };
}
