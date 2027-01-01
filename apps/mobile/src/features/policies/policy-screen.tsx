import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { contactEmail } from '@/lib/contact';
import { goBack } from '@/lib/go-back';
import { useStart } from '@/lib/queries';

import { isPolicy, policies } from './policy-texts';

export function PolicyScreen({ document }: { document: string }) {
  const versions = useStart().data?.policies;
  if (!isPolicy(document)) {
    return (
      <Screen onBack={goBack} footer={<Button label="Go back" onPress={goBack} />}>
        <Heading title="This document does not exist" />
      </Screen>
    );
  }
  const { title, short, parts } = policies[document];
  const version = versions?.[document];
  const inForce = version !== undefined && !version.startsWith('draft');

  return (
    <Screen title={title} onBack={goBack}>
      <View style={styles.part}>
        <AppText kind="titleLg" heading>
          {title}
        </AppText>
        {inForce && (
          <AppText kind="caption" color="textSecondary">
            {`Version ${version}`}
          </AppText>
        )}
      </View>
      {!inForce && (
        <Banner
          tone="warning"
          title="This is a draft"
          text="It is not in force yet. We publish the final text before the first students join."
        />
      )}
      <Card>
        <AppText kind="titleSm" heading>
          In short
        </AppText>
        {short.map((point) => (
          <View key={point} accessible style={styles.point}>
            <Icon name="check" size={20} color="statusSuccessText" />
            <AppText kind="bodySm" style={styles.fill}>
              {point}
            </AppText>
          </View>
        ))}
      </Card>
      {parts.map((part) => (
        <View key={part.title} style={styles.part}>
          <AppText kind="titleSm" heading>
            {part.title}
          </AppText>
          <AppText kind="bodySm">{part.text}</AppText>
        </View>
      ))}
      <AppText kind="caption" color="textSecondary">
        {`We inform you in the app at least 30 days before an important change. Questions? Please write to ${contactEmail}.`}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  part: { gap: 6 },
  point: { flexDirection: 'row', gap: space[12] },
  fill: { flex: 1 },
});
