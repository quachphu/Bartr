import { SizesScreen } from '@/features/preferences/size-screens';
import { useOpened } from '@/features/preferences/use-opened';

export default function SizesRoute() {
  return <SizesScreen opened={useOpened()} />;
}
