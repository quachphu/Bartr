import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { acceptPromises } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { meQuery } from '@/lib/queries';

/** Figma 1.07. The account exists, so Back would only lead to a finished form. */
export function PromisesScreen() {
  const client = useQueryClient();
  const accept = useMutation({
    networkMode: 'always',
    mutationFn: acceptPromises,
    onSuccess: (me) => {
      client.setQueryData(meQuery.queryKey, me);
      enter('/preferences');
    },
  });

  return (
    <Screen
      footer={
        <>
          <Button
            label="I agree to these promises"
            loading={accept.isPending}
            onPress={() => accept.mutate()}
          />
          <Button look="quiet" label="Look around first" onPress={() => enter('/home')} />
        </>
      }
    >
      <Heading
        title="Our community promises"
        text="Every member agrees to these promises, so that everyone can feel respected and safe."
      />
      <View style={styles.promises}>
        <InfoRow
          icon="tag"
          title="I describe my items honestly"
          text="I show every mark and every sign of wear."
        />
        <InfoRow
          icon="clock"
          title="I respect the time of others"
          text="I arrive on time or let the other student know early."
        />
        <InfoRow
          icon="pin"
          title="I meet in public places"
          text="I pay and communicate only in the app."
        />
        <InfoRow icon="user" title="I am respectful" text="I accept every answer politely." />
      </View>
      <View style={styles.links}>
        <Button
          small
          look="quiet"
          underlined
          label="Community Guidelines"
          onPress={() => router.push('/policies/guidelines')}
        />
        <Button
          small
          look="quiet"
          underlined
          label="Terms"
          onPress={() => router.push('/policies/terms')}
        />
      </View>
      <ProblemBanner problem={accept.error} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  promises: { gap: space[20] },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
