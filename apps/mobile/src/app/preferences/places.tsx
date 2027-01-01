import { PlacesScreen } from '@/features/preferences/meeting-screens';
import { useOpened } from '@/features/preferences/use-opened';

export default function PlacesRoute() {
  return <PlacesScreen opened={useOpened()} />;
}
