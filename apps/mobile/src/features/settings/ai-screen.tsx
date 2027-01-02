import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { SwitchRow } from '@/components/list-row';
import { MemberGate } from '@/components/member-gate';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { goBack } from '@/lib/go-back';
import { useAllowAi } from '@/lib/queries';

const title = 'AI for new listings';

/** Figma 16.15. */
export function AiScreen() {
  const allow = useAllowAi();
  return (
    <MemberGate title={title}>
      {(me) => (
        <Screen title={title} onBack={goBack}>
          <ProblemBanner problem={allow.error} />
          <View aria-busy={allow.isPending}>
            <SwitchRow
              icon="needle"
              title="Use AI for new listings"
              // The new position shows at once. A problem puts it back.
              on={allow.isPending ? allow.variables : me.ai_allowed === true}
              onChange={(on) => {
                if (!allow.isPending) allow.mutate(on);
              }}
            />
          </View>
          <InfoRow
            icon="image"
            title="What AI receives"
            text="Only the item photos you take. Hidden location data is removed first."
          />
          <InfoRow
            icon="lock"
            title="What AI never receives"
            text="Your name, email, messages or payments."
          />
          <InfoRow
            icon="edit"
            title="What AI does"
            text="A first draft of title, color, size and description. You check every field."
          />
          <InfoRow
            icon="info"
            title="What AI does not do"
            text="It does not choose the price or the condition, and it does not confirm that a brand is genuine."
          />
          <Button
            underlined
            look="quiet"
            label="Read our Privacy Policy"
            onPress={() => router.push('/policies/privacy')}
          />
        </Screen>
      )}
    </MemberGate>
  );
}
