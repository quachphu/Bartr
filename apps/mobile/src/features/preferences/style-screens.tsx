import { radius, space, type IconName } from '@bartr/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { OptionCard } from '@/components/option-card';
import { Photo } from '@/components/photo';
import { QueryGate } from '@/components/query-gate';
import type { Preferences, Start } from '@/lib/backend';
import { usePreferences, useStart } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

import { StepScreen } from './step-screen';
import type { Opened } from './steps';

import blackDress from '../../../assets/photos/black-dress.jpg';
import camelCoat from '../../../assets/photos/camel-coat.jpg';
import creamSweater from '../../../assets/photos/cream-sweater.jpg';
import denimJacket from '../../../assets/photos/denim-jacket.jpg';
import greenHoodie from '../../../assets/photos/green-hoodie.jpg';
import whiteShirt from '../../../assets/photos/white-shirt.jpg';

const mostStyles = 5;
const pictures: Readonly<Record<string, number>> = {
  Classic: camelCoat,
  Vintage: denimJacket,
  Minimal: whiteShirt,
  Streetwear: greenHoodie,
  Formal: blackDress,
  Cozy: creamSweater,
};

/** Figma 1.18. */
export function StyleScreen({ opened }: { opened: Opened }) {
  return (
    <QueryGate query={usePreferences()}>
      {(data) => <StyleForm preferences={data} opened={opened} />}
    </QueryGate>
  );
}

function StyleForm({ preferences, opened }: { preferences: Preferences; opened: Opened }) {
  const [styles, setStyles] = useState(preferences.styles);
  const [colors, setColors] = useState(preferences.colors);
  const [occasions, setOccasions] = useState(preferences.occasions);
  const { choices } = preferences;
  const isFull = styles.length >= mostStyles;
  const withPicture = choices.styles.filter((style) => pictures[style] !== undefined);
  const words = choices.styles.filter((style) => pictures[style] === undefined);
  const inWords = styles.filter((style) => pictures[style] === undefined);
  const toggle = (style: string) =>
    setStyles(
      styles.includes(style) ? styles.filter((other) => other !== style) : [...styles, style],
    );

  return (
    <StepScreen
      step="style"
      opened={opened}
      title="What is your style?"
      text="Please choose up to five. We use this only to arrange your suggestions."
      changes={{ styles, colors, occasions }}
      next="/preferences/goals"
      skipTo="/preferences/goals"
    >
      <View style={sheet.pictures}>
        {withPicture.map((style) => (
          <StylePicture
            key={style}
            name={style}
            photo={pictures[style]!}
            selected={styles.includes(style)}
            disabled={isFull && !styles.includes(style)}
            onPress={() => toggle(style)}
          />
        ))}
      </View>
      <ChipGroup
        label="More styles"
        options={words}
        selected={inWords}
        max={mostStyles - (styles.length - inWords.length)}
        onChange={(chosen) =>
          setStyles([...styles.filter((style) => pictures[style] !== undefined), ...chosen])
        }
      />
      <ChipGroup
        label="Colors you like"
        options={choices.colors}
        selected={colors}
        onChange={setColors}
      />
      <ChipGroup
        label="Occasions"
        options={choices.occasions}
        selected={occasions}
        onChange={setOccasions}
      />
    </StepScreen>
  );
}

type StylePictureProps = {
  name: string;
  photo: number;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
};

function StylePicture({ name, photo, selected, disabled, onPress }: StylePictureProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      aria-checked={selected}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[sheet.picture, disabled && sheet.off]}
    >
      <View
        style={[
          sheet.frame,
          { borderColor: theme[selected ? 'actionPrimary' : 'borderSubtle'] },
          selected ? sheet.chosen : sheet.notChosen,
        ]}
      >
        <Photo source={photo} shape={1} corner="none" />
      </View>
      <View style={sheet.label}>
        {selected && <Icon name="checkCircle" size={16} />}
        <AppText kind="bodySmStrong" style={sheet.name}>
          {name}
        </AppText>
      </View>
    </Pressable>
  );
}

/** Figma 1.19. */
export function GoalsScreen() {
  const start = useStart().data;
  return (
    <QueryGate query={usePreferences()}>
      {(data) => <GoalsForm preferences={data} switches={start?.switches} />}
    </QueryGate>
  );
}

type Goal = { icon: IconName; text: string };

/** A goal that needs a switched-off part is not offered. */
function goalDetails(switches: Start['switches'] | undefined): Partial<Record<string, Goal>> {
  return {
    'Find affordable clothing': { icon: 'search', text: 'Items that fit, from students near you' },
    'Clear my closet': {
      icon: 'hanger',
      text: switches?.paid_deals ? 'Sell, swap or give items away' : 'Swap or give items away',
    },
    ...(switches?.paid_deals &&
      switches.borrowing && {
        'Borrow for an event': { icon: 'calendar', text: 'Return it after the occasion' },
      }),
    'Reduce waste': { icon: 'refresh', text: 'Keep clothing in use longer' },
  };
}

function GoalsForm({
  preferences,
  switches,
}: {
  preferences: Preferences;
  switches: Start['switches'] | undefined;
}) {
  const [goals, setGoals] = useState(preferences.goals);
  const details = goalDetails(switches);
  return (
    <StepScreen
      step="style"
      opened="setup"
      title="What would you like to do first?"
      text="You may choose more than one. Your Home screen will begin with these."
      changes={{ goals }}
      next="/preferences/places"
      skipTo="/preferences/places"
    >
      <View style={sheet.cards}>
        {preferences.choices.goals.map((goal) => {
          const detail = details[goal];
          return (
            detail && (
              <OptionCard
                key={goal}
                title={goal}
                {...detail}
                selected={goals.includes(goal)}
                onPress={() =>
                  setGoals(
                    goals.includes(goal)
                      ? goals.filter((other) => other !== goal)
                      : [...goals, goal],
                  )
                }
              />
            )
          );
        })}
      </View>
    </StepScreen>
  );
}

const sheet = StyleSheet.create({
  pictures: { flexDirection: 'row', flexWrap: 'wrap', gap: space[12] },
  picture: { flexBasis: '30%', flexGrow: 1, maxWidth: 200, gap: 6 },
  off: { opacity: 0.5 },
  frame: { borderRadius: radius.sm, overflow: 'hidden' },
  chosen: { borderWidth: 2 },
  notChosen: { borderWidth: 1, margin: 0 },
  label: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  name: { flexShrink: 1 },
  cards: { gap: space[12] },
});
