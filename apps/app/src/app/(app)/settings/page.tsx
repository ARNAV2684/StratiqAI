import { Settings } from './settings';
import { Team } from './team/team';

export default function SettingsPage() {
  return <Settings team={<Team />} />;
}
