import { getJobById, getJobNote, listLinks, listSites } from '@/app/actions';
import { WithClientProviders } from '../../components/clientProviders';
import { JobDetails } from './JobDetails';

export default async function JobsPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;

  const formData = new FormData();
  formData.set('jobId', jobId);

  const [sites, links, job, initialNote] = await Promise.all([
    listSites(),
    listLinks(),
    getJobById(formData),
    getJobNote(Number(jobId)),
  ]);

  return (
    <WithClientProviders sites={sites} links={links}>
      <JobDetails job={job} initialNote={initialNote} />
    </WithClientProviders>
  );
}
