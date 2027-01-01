import { StyleScreen } from '@/features/preferences/style-screens';
import { useOpened } from '@/features/preferences/use-opened';

export default function StyleRoute() {
  return <StyleScreen opened={useOpened()} />;
}
