import Link from 'next/link';

export const dynamic = 'force-dynamic';
import { listLinks, listJobs, getProfile, getScanStats } from '../actions';
import { DashboardClient } from './DashboardClient';

export default async function DashboardPage() {
  const [links, profile, scanStats] = await Promise.all([
    listLinks(),
    getProfile(),
    getScanStats(),
  ]);

  const formData = new FormData();
  formData.set('status', 'new');
  formData.set('limit', '5');
  const newJobsResult = await listJobs(formData);

  return (
    <DashboardClient
      links={links}
      profile={profile}
      recentJobs={newJobsResult.jobs}
      scanStats={scanStats}
    />
  );
}

