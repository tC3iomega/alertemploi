export const dynamic = 'force-dynamic';

import { getCV, getProfile } from '../actions';
import { CvClient } from './CvClient';

export default async function CvPage() {
  const [cvText, profile] = await Promise.all([getCV(), getProfile()]);

  const isPaid =
    !!profile?.stripe_subscription_id &&
    !!profile.subscription_ends_at &&
    new Date(profile.subscription_ends_at) > new Date();

  return <CvClient initialCv={cvText} isPaid={isPaid} />;
}
