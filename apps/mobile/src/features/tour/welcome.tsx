import { space } from '@bartr/design-tokens';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { Photo } from '@/components/photo';
import { Screen } from '@/components/screen';

import welcome from '../../../assets/photos/welcome.jpg';

import type { TourOptions } from './tour-pages';

type WelcomeProps = { options: TourOptions; onBegin: () => void; onLogIn: () => void };

/** Figma 0.01. On a short phone the photo is lower, so the words and the button stay in view. */
export function Welcome({ options: { prices, borrowing }, onBegin, onLogIn }: WelcomeProps) {
  const { width, height } = useWindowDimensions();
  const photoHeight = Math.min(420, height * (height < 700 ? 0.3 : 0.48));
  const ways = prices
    ? `Buy, sell, swap${borrowing ? ', borrow' : ''} or give away.`
    : 'Swap or give away.';
  return (
    <Screen
      hero={<Photo source={welcome} shape={Math.min(width, 640) / photoHeight} corner="none" />}
      footer={
        <>
          <Button label="Begin the tour" onPress={onBegin} />
          <Button look="quiet" label="I already have an account" onPress={onLogIn} />
        </>
      }
    >
      <View style={styles.words}>
        <Logo />
        <AppText kind="titleLg" heading>
          Exchange clothing with students on your campus
        </AppText>
        <AppText color="textSecondary">
          {`${ways} All exchanges take place in person, at your university.`}
        </AppText>
        <AppText kind="bodySmStrong" color="textSecondary">
          The tour takes about one minute.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ words: { gap: space[12] } });
