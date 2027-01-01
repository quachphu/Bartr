import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkCard } from '@/components/link-card';
import { LinkRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { changeDraft, useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { confirmed, measured, notSure, type Measured } from '@/lib/item-draft';
import {
  countries,
  sizeChips,
  sizeNotSure,
  sizeWithLabel,
  usualSize,
  type Country,
} from '@/lib/item-words';
import { useItemChoices, useMe } from '@/lib/queries';

const title = 'Size and label';

/** The size is known now. AI reads the photos first, when the student asked for it. */
function openDetails(wantsAi: boolean): void {
  if (wantsAi) router.replace('/new-item/reading');
  else router.dismissTo('/new-item/details');
}

/** Figma 4.22. */
export function LabelScreen() {
  return (
    <Screen title={title} onBack={goBack}>
      <Heading
        title="About the label"
        text="Good clothes often have an old label. Please choose what fits."
      />
      <LinkCard
        icon="tag"
        title="It is blurred or worn"
        text="We help you to take a clear photo."
        onPress={() => router.push('/new-item/label-tips')}
      />
      <LinkCard
        icon="ruler"
        title="It was cut out, or there is none"
        text="You compare the item and measure it."
        onPress={() => router.push('/new-item/measure')}
      />
      <LinkCard
        icon="flag"
        title="It shows a size from another country"
        text="We show the usual size in the United States."
        onPress={() => router.push('/new-item/country')}
      />
    </Screen>
  );
}

/** Figma 4.23. A better photo can be read again, if AI is allowed. */
export function LabelTipsScreen() {
  const { usedAi, wantsAi } = useDraft();
  const canRead = useMe().data?.state === 'active' && (usedAi || wantsAi);
  const again = () => {
    changeDraft({ wantsAi: canRead });
    router.push('/new-item/photos?only=label');
  };
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Take a new photo" onPress={again} />
          <Button
            look="secondary"
            label="Continue without the label"
            onPress={() => router.push('/new-item/measure')}
          />
        </>
      }
    >
      <Heading
        title="Let us try the label once more"
        text="The item can still be in very good condition. You have two choices."
      />
      <InfoRow icon="flash" title="Use daylight" text="Please avoid a shadow on the label." />
      <InfoRow icon="phone" title="Hold the phone closer" text="About 4 inches from the label." />
      <InfoRow icon="hanger" title="Lay the label flat" text="Hold it gently with one finger." />
    </Screen>
  );
}

const sides: { side: Measured; label: string; how: string }[] = [
  { side: 'width', label: 'Width in inches', how: 'From one underarm to the other.' },
  { side: 'length', label: 'Length in inches', how: 'From the shoulder to the lower edge.' },
  {
    side: 'sleeve',
    label: 'Sleeve in inches, optional',
    how: 'From the shoulder to the end of the sleeve.',
  },
];

/** Figma 4.24 and 4.25. */
export function MeasureScreen() {
  return (
    <QueryGate query={useItemChoices()} title={title}>
      {({ materials }) => <MeasureForm materials={materials} />}
    </QueryGate>
  );
}

function MeasureForm({ materials }: { materials: readonly string[] }) {
  const draft = useDraft();
  const wasLetter = sizeChips.some((letter) => letter === draft.size);
  const [size, setSize] = useState(wasLetter || draft.size === sizeNotSure ? draft.size : '');
  const [values, setValues] = useState(draft.measurements);
  const [material, setMaterial] = useState(draft.material);
  const [explains, setExplains] = useState(false);
  const numbers = measured({ measurements: values });
  const wrong = (side: Measured) => {
    if (values[side].trim() === '') return undefined;
    const value = numbers[side];
    return value === undefined || value < 1 || value > 100
      ? 'Please enter a number from 1 to 100.'
      : undefined;
  };
  // Without a letter, only the numbers can help the other student.
  const needsNumbers = size === sizeNotSure && (!numbers.width || !numbers.length);
  const isWrong = sides.some(({ side }) => wrong(side) !== undefined);

  const use = () => {
    changeDraft({
      size,
      sizeIsEstimate: true,
      measurements: values,
      material,
      toCheck: confirmed(draft, 'size'),
    });
    openDetails(draft.wantsAi);
  };

  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          {needsNumbers && (
            <AppText kind="bodySm" color="textSecondary">
              Please add the width and the length to continue.
            </AppText>
          )}
          <Button
            label="Use these details"
            disabled={size === '' || needsNumbers || isWrong}
            onPress={use}
          />
        </>
      }
    >
      <Heading
        title="Which size is closest?"
        text="Please compare it with something that fits you."
      />
      <ChipGroup
        single
        label="Closest size"
        options={[...sizeChips, sizeNotSure]}
        selected={[size]}
        onChange={([answer = '']) => setSize(answer)}
      />
      <AppText>Numbers help more than a letter. Please lay the item flat.</AppText>
      {sides.map(({ side, label }) => (
        <TextField
          key={side}
          label={label}
          keyboardType="decimal-pad"
          maxLength={5}
          value={values[side]}
          problem={wrong(side)}
          onChangeText={(text) => setValues({ ...values, [side]: text })}
        />
      ))}
      <LinkRow icon="ruler" title="How to measure" onPress={() => setExplains(true)} />
      <ChipGroup
        single
        label="Material, optional"
        options={[...materials, notSure]}
        selected={[material]}
        onChange={([answer = '']) => setMaterial(answer)}
      />
      <Banner
        tone="info"
        title="Students will see that the size is estimated"
        text="This is fair to everyone, and it prevents questions later."
      />
      <Sheet visible={explains} title="How to measure" onClose={() => setExplains(false)}>
        {sides.map(({ side, how }) => (
          <InfoRow
            key={side}
            icon="ruler"
            title={side.charAt(0).toUpperCase() + side.slice(1)}
            text={how}
          />
        ))}
        <View style={styles.space} />
        <Button label="I understand" onPress={() => setExplains(false)} />
      </Sheet>
    </Screen>
  );
}

/** Figma 4.28. The suggestion waits for the student, like every suggestion. */
export function CountryScreen() {
  const draft = useDraft();
  const [country, setCountry] = useState<Country>('Europe');
  const [label, setLabel] = useState('');
  const [chosen, setChosen] = useState<string>();
  const suggestion = usualSize(country, label);
  const size = chosen ?? suggestion ?? '';

  const use = () => {
    changeDraft({
      size: sizeWithLabel(size, country, label),
      sizeIsEstimate: country === 'Not sure',
      toCheck: confirmed(draft, 'size'),
    });
    openDetails(draft.wantsAi);
  };

  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <Button label="Use this size" disabled={size === '' || label.trim() === ''} onPress={use} />
      }
    >
      <Heading
        title="Which size is on the label?"
        text="We show the usual size in the United States next to it."
      />
      <ChipGroup
        single
        label="Country or region"
        options={countries}
        selected={[country]}
        onChange={([answer]) => {
          setCountry(answer as Country);
          setChosen(undefined);
        }}
      />
      <TextField
        label="Size on the label"
        placeholder="For example: 48"
        maxLength={4}
        autoCapitalize="characters"
        value={label}
        onChangeText={(text) => {
          setLabel(text.replace(/[^A-Za-z0-9.]/g, ''));
          setChosen(undefined);
        }}
      />
      <ChipGroup
        single
        label="Usual size in the United States"
        options={sizeChips}
        selected={[size]}
        toCheck={chosen === undefined && suggestion !== undefined}
        help={
          suggestion || label === ''
            ? 'Sizes differ by brand. Please compare it with the item.'
            : 'This size has no clear match. Please choose the closest one.'
        }
        onChange={([answer]) => setChosen(answer)}
      />
      <LinkRow
        icon="ruler"
        title="Add measurements"
        onPress={() => router.push('/new-item/measure')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ space: { height: space[4] } });
