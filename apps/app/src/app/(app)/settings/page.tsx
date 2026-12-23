import { requireOnboardedMember } from '@/lib/auth/session';
import { Settings, TwoStep } from './settings';
import { Team } from './team/team';

export default async function SettingsPage() {
  const { twoStepOn } = await requireOnboardedMember();
  return <Settings twoStep={<TwoStep on={twoStepOn} />} team={<Team />} />;
}
