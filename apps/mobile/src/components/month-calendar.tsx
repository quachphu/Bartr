import { radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { addMonths, longDayWords, monthOf, monthWords, weeksOf, type Range } from '@/lib/days';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

type MonthCalendarProps = {
  /** The days that can be pressed are between these two. */
  first: string;
  last: string;
  /** Crossed out. They cannot be pressed, except when `canOpen` is on. */
  closed: readonly string[];
  /** The owner of the item blocks and opens days here. */
  canOpen?: boolean;
  range?: Range;
  onPress: (day: string) => void;
};

const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** One month with arrows. Closed days are crossed out, so nobody has to see the color. */
export function MonthCalendar(props: MonthCalendarProps) {
  const { first, last, closed, canOpen = false, range, onPress } = props;
  const theme = useTheme();
  // On a very small phone, seven days need the whole width to be large enough for a finger.
  const isSmall = useWindowDimensions().width < 360;
  const [month, setMonth] = useState(monthOf(range?.first ?? first));

  const day = (date: string | null, index: number) => {
    if (date === null) return <View key={`empty-${String(index)}`} style={styles.day} />;
    const isClosed = closed.includes(date);
    const isOff = date < first || date > last || (isClosed && !canOpen);
    const isEnd = date === range?.first || date === range?.last;
    const isBetween = range !== undefined && date > range.first && date < range.last;
    const words = isClosed ? [canOpen ? 'blocked' : 'not available'] : [];
    if (date === range?.first) words.push('pickup');
    if (isBetween) words.push('chosen');
    if (date === range?.last && !isClosed) words.push('return');
    return (
      <Pressable
        key={date}
        accessibilityRole={canOpen ? 'checkbox' : 'button'}
        accessibilityLabel={[longDayWords(date), ...words].join(', ')}
        aria-checked={canOpen ? isClosed : undefined}
        aria-disabled={isOff}
        disabled={isOff}
        onPress={() => onPress(date)}
        style={({ pressed }) => [
          styles.day,
          isBetween && { backgroundColor: theme.bgTertiary },
          isEnd && [styles.end, { backgroundColor: theme.actionPrimary }],
          pressed && !isEnd && { backgroundColor: theme.bgTertiary },
        ]}
      >
        <AppText
          kind="body"
          maxFontSizeMultiplier={1.6}
          color={isEnd ? 'textInverse' : isOff || isClosed ? 'textSecondary' : 'textPrimary'}
          style={[isClosed && styles.crossed, isOff && !isClosed && styles.past]}
        >
          {String(Number(date.slice(8)))}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.calendar, isSmall && styles.wide]}>
      <View style={styles.top}>
        {month > monthOf(first) ? (
          <IconButton
            label="Previous month"
            icon="chevronLeft"
            onPress={() => setMonth(addMonths(month, -1))}
          />
        ) : (
          <View style={styles.side} />
        )}
        <AppText kind="titleSm" heading accessibilityLiveRegion="polite" style={styles.month}>
          {monthWords(month)}
        </AppText>
        {month < monthOf(last) ? (
          <IconButton
            label="Next month"
            icon="chevronRight"
            onPress={() => setMonth(addMonths(month, 1))}
          />
        ) : (
          <View style={styles.side} />
        )}
      </View>
      <View aria-hidden style={styles.week}>
        {weekdays.map((name, index) => (
          <View key={String(index)} style={styles.name}>
            <AppText kind="caption" color="textSecondary" maxFontSizeMultiplier={1.6}>
              {name}
            </AppText>
          </View>
        ))}
      </View>
      {weeksOf(month).map((week, index) => (
        <View key={`${month}-${String(index)}`} style={styles.week}>
          {week.map(day)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: space[2] },
  wide: { marginHorizontal: -space[20] },
  top: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  side: { width: 48 },
  month: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  name: { flex: 1, alignItems: 'center', paddingVertical: space[4] },
  day: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  end: { borderRadius: radius.sm },
  crossed: { textDecorationLine: 'line-through' },
  past: { opacity: 0.6 },
});
