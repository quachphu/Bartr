import { TimesScreen } from '@/features/preferences/meeting-screens';
import { useOpened } from '@/features/preferences/use-opened';

export default function TimesRoute() {
  return <TimesScreen opened={useOpened()} />;
}
