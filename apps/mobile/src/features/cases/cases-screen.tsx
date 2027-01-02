import type { IconName } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { LinkRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import type { Case } from '@/lib/backend';
import { aboutWords } from '@/lib/case-words';
import { dayWords } from '@/lib/item-words';
import { goBack } from '@/lib/go-back';
import { useCases } from '@/lib/queries';

const icons: Record<Case['kind'], IconName> = {
  report: 'flag',
  problem: 'exchange',
  loan: 'calendar',
  image: 'lock',
  help: 'help',
  data: 'user',
  review: 'refresh',
};

const stateOf = ({ can_answer, closed_at }: Case) =>
  can_answer
    ? 'Please tell us your view'
    : closed_at
      ? `Finished on ${dayWords(closed_at)}`
      : 'We are reviewing it';

/** Figma 17.19. */
export function CasesScreen() {
  return (
    <QueryGate query={useCases()} title="My reports">
      {(cases) => (
        <Screen title="My reports" onBack={goBack}>
          {cases.length === 0 ? (
            <EmptyState
              icon="flag"
              title="You have no reports"
              text="Everything that you report or ask our team appears here."
              action="Contact our team"
              onAction={() => router.push('/help/contact')}
            />
          ) : (
            <>
              <AppText kind="bodySm" color="textSecondary">
                Your reports, and your questions to our team. Only you and our team can see this
                list.
              </AppText>
              <View>
                {cases.map((one) => (
                  <LinkRow
                    key={one.id}
                    icon={icons[one.kind]}
                    title={`${one.number}, ${aboutWords(one)}`}
                    detail={stateOf(one)}
                    onPress={() => router.push(`/cases/${one.id}`)}
                  />
                ))}
              </View>
            </>
          )}
        </Screen>
      )}
    </QueryGate>
  );
}
