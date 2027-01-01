import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { enter } from '@/lib/enter';

export default function NotFoundRoute() {
  return (
    <Screen>
      <EmptyState
        icon="search"
        title="This page does not exist"
        text="The link may be old or incomplete."
        action="Return to the start"
        onAction={() => enter('/')}
      />
    </Screen>
  );
}
