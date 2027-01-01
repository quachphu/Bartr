import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { FactRow, SwitchRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import type { CampusPlace, Preferences } from '@/lib/backend';
import { useCampusPlaces, usePreferences } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

import { StepScreen } from './step-screen';
import type { Opened } from './steps';

/** Figma 1.23. */
export function PlacesScreen({ opened }: { opened: Opened }) {
  const preferences = usePreferences();
  return (
    <QueryGate query={useCampusPlaces()}>
      {(places) => (
        <QueryGate query={preferences}>
          {(data) => <PlacesForm places={places} saved={data.places} opened={opened} />}
        </QueryGate>
      )}
    </QueryGate>
  );
}

type PlacesFormProps = {
  places: readonly CampusPlace[];
  saved: readonly string[];
  opened: Opened;
};

function PlacesForm({ places, saved, opened }: PlacesFormProps) {
  const [chosen, setChosen] = useState(saved);
  const [area, setArea] = useState<string>();
  const areas = [...new Set(places.map((place) => place.area))];
  const shown = places.filter((place) => !area || place.area === area);
  return (
    <StepScreen
      step="places"
      opened={opened}
      title="Where would you like to meet?"
      text="Please choose the public places that you pass often."
      changes={{ places: chosen }}
      next="/preferences/times"
      skipTo="/preferences/times"
    >
      {areas.length > 1 && (
        <ChipGroup
          single
          label="Area of campus"
          options={['All', ...areas]}
          selected={[area ?? 'All']}
          onChange={([answer]) => setArea(answer === 'All' ? undefined : answer)}
        />
      )}
      <View>
        {shown.map(({ id, name, note }) => (
          <SwitchRow
            key={id}
            icon="pin"
            title={name}
            detail={note}
            on={chosen.includes(id)}
            onChange={(on) =>
              setChosen(on ? [...chosen, id] : chosen.filter((other) => other !== id))
            }
          />
        ))}
      </View>
      <AppText kind="bodySm" color="textSecondary">
        {places.length === 0
          ? 'The list of approved places for your campus is not ready yet. You can add yours later in your profile.'
          : 'Suggestions come from a list approved for BARTR. Please never meet in a private room or a home.'}
      </AppText>
    </StepScreen>
  );
}

const days = [
  ['mon', 'Mon', 'Monday'],
  ['tue', 'Tue', 'Tuesday'],
  ['wed', 'Wed', 'Wednesday'],
  ['thu', 'Thu', 'Thursday'],
  ['fri', 'Fri', 'Friday'],
] as const;
const parts = ['morning', 'midday', 'afternoon'] as const;
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Figma 1.24. */
export function TimesScreen({ opened }: { opened: Opened }) {
  return (
    <QueryGate query={usePreferences()}>
      {(data) => <TimesForm saved={data.free_times} opened={opened} />}
    </QueryGate>
  );
}

function TimesForm({ saved, opened }: { saved: readonly string[]; opened: Opened }) {
  const theme = useTheme();
  const [times, setTimes] = useState(saved);
  const toggle = (time: string) =>
    setTimes(times.includes(time) ? times.filter((other) => other !== time) : [...times, time]);
  return (
    <StepScreen
      step="times"
      opened={opened}
      title="When are you usually available?"
      text="We suggest times that suit both students."
      changes={{ free_times: times }}
      next="/preferences/visible"
      skipTo="/preferences/visible"
    >
      <View style={styles.week}>
        <View aria-hidden style={styles.day}>
          <View style={styles.dayName} />
          {parts.map((part) => (
            <AppText
              key={part}
              kind="caption"
              color="textSecondary"
              maxFontSizeMultiplier={1.3}
              style={styles.part}
            >
              {capital(part)}
            </AppText>
          ))}
        </View>
        {days.map(([key, short, long]) => (
          <View key={key} style={styles.day}>
            <AppText
              aria-hidden
              kind="bodySmStrong"
              maxFontSizeMultiplier={1.3}
              style={styles.dayName}
            >
              {short}
            </AppText>
            {parts.map((part) => {
              const time = `${key}_${part}`;
              const on = times.includes(time);
              return (
                <Pressable
                  key={part}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${long} ${part}`}
                  aria-checked={on}
                  onPress={() => toggle(time)}
                  style={[
                    styles.cell,
                    on
                      ? { backgroundColor: theme.actionPrimary, borderColor: theme.borderStrong }
                      : { backgroundColor: theme.bgSurface, borderColor: theme.borderDefault },
                  ]}
                >
                  {on && <Icon name="check" size={20} color="textInverse" />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <AppText kind="bodySm" color="textSecondary">
        Other students see only the times that you suggest for a meetup, not this table.
      </AppText>
    </StepScreen>
  );
}

/** Figma 1.27. */
export function VisibleScreen({ opened }: { opened: Opened }) {
  return (
    <QueryGate query={usePreferences()}>
      {(data) => <VisibleForm preferences={data} opened={opened} />}
    </QueryGate>
  );
}

function VisibleForm({ preferences, opened }: { preferences: Preferences; opened: Opened }) {
  const [changes, setChanges] = useState({
    show_style: preferences.show_style,
    show_items: preferences.show_items,
    use_saved_items: preferences.use_saved_items,
  });
  return (
    <StepScreen
      step="visible"
      opened={opened}
      title="You decide what others see"
      text="Your full name, school email, sizes, location and payment details always remain private."
      changes={changes}
      next="/preferences/review"
    >
      <View>
        <AppText kind="label" color="textSecondary">
          Verified students can see
        </AppText>
        <FactRow icon="user" title="My preferred name" detail="Always" />
        <FactRow icon="star" title="My reviews" detail="Always" />
        <SwitchRow
          icon="heart"
          title="My style and collections"
          on={changes.show_style}
          onChange={(on) => setChanges({ ...changes, show_style: on })}
        />
        <SwitchRow
          icon="hanger"
          title="My other items"
          on={changes.show_items}
          onChange={(on) => setChanges({ ...changes, show_items: on })}
        />
      </View>
      <View>
        <AppText kind="label" color="textSecondary">
          Personal suggestions
        </AppText>
        <SwitchRow
          icon="settings"
          title="Use my saved items for suggestions"
          on={changes.use_saved_items}
          onChange={(on) => setChanges({ ...changes, use_saved_items: on })}
        />
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  week: { gap: space[8] },
  day: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  dayName: { width: 44 },
  part: { flex: 1, textAlign: 'center' },
  cell: {
    flex: 1,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.sm,
  },
});
