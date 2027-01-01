import { router } from 'expo-router';

import { LinkRow } from '@/components/list-row';
import type { Preferences } from '@/lib/backend';

import { sizeSummary } from './size-lists';
import { toChange } from './steps';

const count = (amount: number, one: string, many: string) =>
  amount === 0 ? 'Not added' : `${String(amount)} ${amount === 1 ? one : many}`;

/** The saved answers, each with a way to change it. Used in the review and on the profile. */
export function AnswerRows({ preferences }: { preferences: Preferences }) {
  const { sizes, styles, places, free_times: times } = preferences;
  const days = new Set(times.map((time) => time.slice(0, 3))).size;
  return (
    <>
      <LinkRow
        icon="ruler"
        title="Sizes"
        detail={sizeSummary('tops', sizes)}
        onPress={() => router.push(toChange('sizes'))}
      />
      <LinkRow
        icon="heart"
        title="Style"
        detail={count(styles.length, 'style', 'styles')}
        onPress={() => router.push(toChange('style'))}
      />
      <LinkRow
        icon="pin"
        title="Meetup places"
        detail={count(places.length, 'place', 'places')}
        onPress={() => router.push(toChange('places'))}
      />
      <LinkRow
        icon="clock"
        title="Availability"
        detail={count(days, 'day', 'days')}
        onPress={() => router.push(toChange('times'))}
      />
      <LinkRow
        icon="lock"
        title="What others see"
        detail="You decide"
        onPress={() => router.push(toChange('visible'))}
      />
    </>
  );
}
