import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { InfoRow } from '@/components/info-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Seal } from '@/components/seal';
import { agreeToPolicies, codeOf, type NewPolicy } from '@/lib/backend';
import { shortDayWords } from '@/lib/days';
import { enter } from '@/lib/enter';
import { meQuery, useMe } from '@/lib/queries';

const shortNames = {
  terms: 'Terms',
  guidelines: 'Community Guidelines',
  privacy: 'Privacy Policy',
} as const;

/** Figma 18.15. Only at the start of the app, so a student with an open exchange can always reach it. */
export function NewPoliciesScreen() {
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) =>
        me?.state === 'active' && me.new_policies.length > 0 ? (
          <Changes changed={me.new_policies} />
        ) : (
          <Redirect href="/home" />
        )
      }
    </QueryGate>
  );
}

function Changes({ changed }: { changed: readonly NewPolicy[] }) {
  const client = useQueryClient();
  const agree = useMutation({
    networkMode: 'always',
    mutationFn: () => agreeToPolicies(changed),
    onSuccess: (me) => {
      client.setQueryData(meQuery.queryKey, me);
      enter('/home');
    },
    // A newer version came in this moment. The student agrees only to what is on the screen.
    onError: (problem) =>
      codeOf(problem) === 'policies_changed' ? client.invalidateQueries(meQuery) : undefined,
  });
  const [first] = changed;
  const from = changed.find(({ valid_from }) => valid_from)?.valid_from;
  const differences = changed.flatMap(({ document, changes }) =>
    changes.map((change) => ({ ...change, document })),
  );
  return (
    <Screen
      footer={
        <>
          <Button label="I agree" loading={agree.isPending} onPress={() => agree.mutate()} />
          {changed.map(({ document }) => (
            <Button
              key={document}
              look="secondary"
              label={`Read the full ${shortNames[document]}`}
              onPress={() => router.push(`/policies/${document}`)}
            />
          ))}
          <Button
            look="quiet"
            label="I do not agree"
            onPress={() => router.push('/settings/delete')}
          />
        </>
      }
    >
      <View style={styles.top}>
        <Seal icon="info" />
        <AppText kind="titleLg" heading style={styles.centered}>
          {changed.length === 1 && first
            ? `We updated our ${shortNames[first.document]}`
            : 'We updated our policies'}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {from ? `The changes are valid from ${shortDayWords(from)}. ` : ''}
          Please take a moment to review them.
        </AppText>
      </View>
      {differences.length > 0 && (
        <Card>
          <AppText kind="bodyStrong">What is different</AppText>
          {differences.map(({ title, text, document }) => (
            <InfoRow
              key={`${document} ${title}`}
              icon={document === 'privacy' ? 'lock' : 'info'}
              title={title}
              text={text}
            />
          ))}
        </Card>
      )}
      <ProblemBanner problem={agree.error} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: space[12], paddingTop: space[24] },
  centered: { textAlign: 'center' },
});
