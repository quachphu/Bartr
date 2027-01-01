import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { goBack } from '@/lib/go-back';

import { useAccountDraft } from './account-draft';

/** The same limit as in the database. */
const longest = 40;

/** Figma 1.04 and 1.37. */
export function NameScreen() {
  const [draft, change] = useAccountDraft();
  const [tried, setTried] = useState(false);
  const firstMissing = draft.firstName.trim() === '';
  const lastMissing = draft.lastName.trim() === '';

  const next = () => {
    setTried(true);
    if (!firstMissing && !lastMissing) router.push('/join/username');
  };

  return (
    <Screen
      title="Create your account"
      onBack={goBack}
      footer={<Button label="Continue" onPress={next} />}
    >
      <Heading
        title="What is your name?"
        text="We use your full name only for receipts, support and account security. It is never shown to other students."
      />
      <TextField
        label="Legal first name"
        value={draft.firstName}
        onChangeText={(firstName) => change({ firstName })}
        problem={tried && firstMissing ? 'Please enter your legal first name.' : undefined}
        maxLength={longest}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
      />
      <TextField
        label="Legal last name"
        value={draft.lastName}
        onChangeText={(lastName) => change({ lastName })}
        problem={tried && lastMissing ? 'Please enter your legal last name.' : undefined}
        maxLength={longest}
        autoComplete="family-name"
        textContentType="familyName"
        autoCapitalize="words"
      />
      <TextField
        label="Preferred name (optional)"
        value={draft.preferredName}
        onChangeText={(preferredName) => change({ preferredName })}
        help="This is the only name that other verified students see."
        maxLength={longest}
        autoComplete="nickname"
        textContentType="nickname"
        autoCapitalize="words"
      />
      <View accessible style={styles.privacy}>
        <Icon name="lock" color="textSecondary" />
        <AppText kind="bodySm" color="textSecondary" style={styles.fill}>
          We do not ask for your birthday, home address or phone number.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  privacy: { flexDirection: 'row', gap: space[12] },
  fill: { flex: 1 },
});
