import { createClient } from '@/lib/supabase/server';
import { getJobById, getJobNote, listLinks, listSites } from '@/app/actions';
import { WithClientProviders } from '../../components/clientProviders';
import { JobDetails } from './JobDetails';

export default async function JobsPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const jobIdNum = Number(jobId);

  const formData = new FormData();
  formData.set('jobId', jobId);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [sites, links, job, initialNote] = await Promise.all([
    listSites(),
    listLinks(),
    getJobById(formData),
    getJobNote(jobIdNum),
  ]);

  // Charger profil + match existant pour abonnés
  let isPaid = false;
  let hasCV = false;
  let initialMatch: { score: number; explanation: string } | null = null;

  if (user) {
    const [profileRes, matchRes] = await Promise.all([
      (supabase.from('profiles') as any)
        .select('plan, subscription_ends_at, stripe_subscription_id, cv_text')
        .eq('user_id', user.id)
        .maybeSingle(),
      (supabase as any)
        .from('job_matches')
        .select('score, explanation')
        .eq('job_id', jobIdNum)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);
    const p = profileRes.data as any;
    isPaid =
      !!p?.stripe_subscription_id &&
      !!p?.subscription_ends_at &&
      new Date(p.subscription_ends_at) > new Date();
    hasCV = !!(p?.cv_text && (p.cv_text as string).trim().length >= 50);
    initialMatch = matchRes.data
      ? { score: (matchRes.data as any).score, explanation: (matchRes.data as any).explanation }
      : null;
  }

  return (
    <WithClientProviders sites={sites} links={links}>
      <JobDetails
        job={job}
        initialNote={initialNote}
        initialMatch={initialMatch}
        isPaid={isPaid}
        hasCV={hasCV}
      />
    </WithClientProviders>
  );
}
