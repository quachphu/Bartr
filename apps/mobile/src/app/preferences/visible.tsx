import { VisibleScreen } from '@/features/preferences/meeting-screens';
import { useOpened } from '@/features/preferences/use-opened';

export default function VisibleRoute() {
  return <VisibleScreen opened={useOpened()} />;
}
