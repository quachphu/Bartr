import { policies } from '@bartr/content';
import { space } from '@bartr/design-tokens';
import { useMutation } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { FactRow, LinkRow, SwitchRow } from '@/components/list-row';
import { Logo } from '@/components/logo';
import { OptionCard } from '@/components/option-card';
import { Screen } from '@/components/screen';
import { openWebsite } from '@/lib/contact';
import { goBack } from '@/lib/go-back';
import { changeLook, useLook } from '@/lib/look';

/** Figma 16.07. */
export function LookScreen() {
  const { colors, stillScreens } = useLook();
  return (
    <Screen title="How BARTR looks" onBack={goBack}>
      <View accessibilityRole="radiogroup" aria-label="Light or dark" style={styles.choices}>
        <AppText kind="label">Light or dark</AppText>
        <OptionCard
          single
          icon="phone"
          title="Same as my phone"
          text="Follows the setting of your phone"
          selected={colors === 'phone'}
          onPress={() => changeLook({ colors: 'phone' })}
        />
        <OptionCard
          single
          title="Light"
          selected={colors === 'light'}
          onPress={() => changeLook({ colors: 'light' })}
        />
        <OptionCard
          single
          title="Dark"
          selected={colors === 'dark'}
          onPress={() => changeLook({ colors: 'dark' })}
        />
      </View>
      <View style={styles.choices}>
        <AppText kind="label">Text size</AppText>
        <Card tinted>
          <AppText>Text follows the size you set on your phone.</AppText>
        </Card>
      </View>
      <SwitchRow
        icon="swap"
        title="Less movement"
        detail="Screens change without sliding"
        on={stillScreens}
        onChange={(on) => changeLook({ stillScreens: on })}
      />
    </Screen>
  );
}

const permissions = [
  ['camera', 'Camera', 'For item photos and codes'],
  ['image', 'Photos', 'Only the photos that you select'],
] as const;

/** Figma 16.12. Only what the app really asks for today. */
export function PermissionsScreen() {
  const open = useMutation({ networkMode: 'always', mutationFn: () => Linking.openSettings() });
  return (
    <Screen
      title="Permissions"
      onBack={goBack}
      footer={
        // A browser has no such page.
        Platform.OS !== 'web' && (
          <Button label="Open phone settings" onPress={() => open.mutate()} />
        )
      }
    >
      <AppText color="textSecondary">
        You can change each permission at any time in the settings of your phone.
      </AppText>
      {permissions.map(([icon, title, text]) => (
        <InfoRow key={title} icon={icon} title={title} text={text} />
      ))}
      <Card tinted>
        <AppText kind="bodyStrong">Your photos stay private</AppText>
        <AppText kind="bodySm">
          We remove hidden location data from every photo before it is published. BARTR never asks
          for your location or your contacts.
        </AppText>
      </Card>
      {open.error && (
        <Banner
          tone="warning"
          title="We could not open the settings"
          text="Please open the settings of your phone and select BARTR."
        />
      )}
    </Screen>
  );
}

/** Figma 16.08. */
export function AboutScreen() {
  const open = useMutation({ networkMode: 'always', mutationFn: openWebsite });
  return (
    <Screen title="About BARTR" onBack={goBack}>
      <View style={styles.about}>
        <Logo />
        <AppText color="textSecondary">
          Clothing exchange for students, on campus. Created by Team ReThread.
        </AppText>
      </View>
      <View>
        <LinkRow icon="share" title="Our website" onPress={() => open.mutate()} />
        {open.error && (
          <Banner
            tone="warning"
            title="We could not open the website"
            text="Please open bartrinc.com in your browser."
          />
        )}
        <FactRow icon="info" title="Version" detail={Constants.expoConfig?.version ?? 'Unknown'} />
      </View>
      <AppText kind="bodySm" color="textSecondary">
        BARTR is not a service of any university.
      </AppText>
    </Screen>
  );
}

/** Figma 16.23. The other documents follow when they are written and checked. */
export function PoliciesScreen() {
  return (
    <Screen title="Terms and policies" onBack={goBack}>
      <Heading title="Terms and policies" text="Written in plain language." />
      <View>
        {(['terms', 'privacy', 'guidelines'] as const).map((document) => (
          <LinkRow
            key={document}
            icon={document === 'privacy' ? 'lock' : document === 'terms' ? 'info' : 'user'}
            title={policies[document].title}
            onPress={() => router.push(`/policies/${document}`)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { gap: space[12] },
  about: { alignItems: 'flex-start', gap: space[16] },
});
