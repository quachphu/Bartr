import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { LinkRow } from '@/components/list-row';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import type { Answers, Measurements, Preferences, SizeGroup } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { usePreferences, useSavePreferences } from '@/lib/queries';

import {
  isSizePage,
  measureFields,
  mostSizes,
  readMeasure,
  shoeSizes,
  sizePages,
  sizeSummary,
  type SizePageId,
} from './size-lists';
import { StepScreen } from './step-screen';
import type { Opened } from './steps';

const toggle = (list: readonly string[], value: string) =>
  list.includes(value) ? list.filter((other) => other !== value) : [...list, value];

/** Figma 1.11. */
export function SectionsScreen() {
  return (
    <QueryGate query={usePreferences()}>{(data) => <SectionsForm preferences={data} />}</QueryGate>
  );
}

function SectionsForm({ preferences }: { preferences: Preferences }) {
  const [sections, setSections] = useState(preferences.sections);
  return (
    <StepScreen
      step="sizes"
      opened="setup"
      title="Which sections would you like to see?"
      text="You may choose more than one. This only changes the order of items."
      changes={{ sections }}
      mainLabel="Continue to sizes"
      next="/preferences/sizes"
      skipTo="/preferences/style"
    >
      <View style={styles.cards}>
        {preferences.choices.sections.map((section) => (
          <OptionCard
            key={section}
            icon="hanger"
            title={section}
            selected={sections.includes(section)}
            onPress={() => setSections(toggle(sections, section))}
          />
        ))}
      </View>
      <AppText kind="bodySm" color="textSecondary">
        Why we ask: size labels differ between sections. We do not ask for your gender.
      </AppText>
    </StepScreen>
  );
}

/** Figma 1.12. Each group saves itself, so this screen always shows what is saved. */
export function SizesScreen({ opened }: { opened: Opened }) {
  return (
    <QueryGate query={usePreferences()}>
      {(data) => <SizesForm preferences={data} opened={opened} />}
    </QueryGate>
  );
}

function SizesForm({ preferences, opened }: { preferences: Preferences; opened: Opened }) {
  const [fit, setFit] = useState(preferences.fit);
  const { sizes, measurements } = preferences;
  const measured = measureFields.filter(({ key }) => measurements[key] !== undefined).length;
  return (
    <StepScreen
      step="sizes"
      opened={opened}
      title="Your sizes"
      text="Add up to four sizes in each group. Only you can see them."
      changes={{ fit }}
      next="/preferences/style"
      skipTo="/preferences/style"
    >
      <View>
        {(Object.keys(sizePages) as SizePageId[]).map((id) => (
          <LinkRow
            key={id}
            icon={sizePages[id].icon}
            title={id === 'tops' ? 'Tops' : sizePages[id].title}
            detail={sizeSummary(id, sizes)}
            onPress={() =>
              router.push({ pathname: '/preferences/size/[group]', params: { group: id } })
            }
          />
        ))}
        <LinkRow
          icon="ruler"
          title="Measurements"
          detail={measured ? `${String(measured)} added` : 'Optional'}
          onPress={() => router.push('/preferences/measurements')}
        />
      </View>
      <ChipGroup
        label="How do you like clothes to fit?"
        options={preferences.choices.fit}
        selected={fit}
        onChange={setFit}
      />
    </StepScreen>
  );
}

/** Figma 1.13 to 1.16. */
export function SizeGroupScreen({ group }: { group: string }) {
  const preferences = usePreferences();
  if (!isSizePage(group)) return <UnknownPage />;
  return (
    <QueryGate query={preferences} title="Your sizes">
      {(data) => <SizeGroupForm id={group} preferences={data} />}
    </QueryGate>
  );
}

function SizeGroupForm({ id, preferences }: { id: SizePageId; preferences: Preferences }) {
  const page = sizePages[id];
  const [sizes, setSizes] = useState(preferences.sizes);
  const change = (group: SizeGroup, answer: string[]) =>
    setSizes(
      group === 'shoe_system'
        ? { ...sizes, shoe_system: answer, shoes: [] }
        : { ...sizes, [group]: answer },
    );
  return (
    <SavePage title={page.title} text={page.text} changes={{ sizes }}>
      {page.questions.map(({ group, label, options }) => (
        <ChipGroup
          key={group}
          single={group === 'shoe_system'}
          label={label}
          options={group === 'shoes' ? shoeSizes(sizes.shoe_system?.[0]) : options}
          selected={sizes[group] ?? []}
          max={mostSizes}
          onChange={(answer) => change(group, answer)}
        />
      ))}
      <Button
        small
        look="quiet"
        label="My size is not listed"
        onPress={() => router.push('/preferences/measurements')}
      />
    </SavePage>
  );
}

/** Figma 1.17. */
export function MeasurementsScreen() {
  return (
    <QueryGate query={usePreferences()} title="Your sizes">
      {({ measurements }) => <MeasurementsForm saved={measurements} />}
    </QueryGate>
  );
}

const units = { in: 'Inches', cm: 'Centimeters' } as const;

function MeasurementsForm({ saved }: { saved: Measurements }) {
  const [unit, setUnit] = useState<'in' | 'cm'>(saved.unit ?? 'in');
  const [texts, setTexts] = useState(
    () =>
      Object.fromEntries(
        measureFields.map(({ key }) => [key, saved[key] === undefined ? '' : String(saved[key])]),
      ) as Record<(typeof measureFields)[number]['key'], string>,
  );
  const values = measureFields.map(({ key }) => [key, readMeasure(texts[key])] as const);
  const measurements = {
    unit,
    ...Object.fromEntries(values.filter(([, value]) => typeof value === 'number')),
  };
  return (
    <SavePage
      title="Measurements"
      text="Optional. We compare them with the measurements in each listing."
      changes={{ measurements }}
      blocked={values.some(([, value]) => value === null)}
    >
      <ChipGroup
        single
        label="Unit"
        options={Object.values(units)}
        selected={[units[unit]]}
        onChange={([answer]) => setUnit(answer === units.cm ? 'cm' : 'in')}
      />
      {measureFields.map(({ key, label }) => (
        <TextField
          key={key}
          label={label}
          value={texts[key]}
          onChangeText={(text) => setTexts({ ...texts, [key]: text })}
          inputMode="decimal"
          maxLength={6}
          problem={
            readMeasure(texts[key]) === null ? 'Please use a number, such as 28.5.' : undefined
          }
        />
      ))}
      <AppText kind="bodySm" color="textSecondary">
        Your measurements are private. They are never shown on your profile or used for advertising.
      </AppText>
    </SavePage>
  );
}

type SavePageProps = {
  title: string;
  text: string;
  changes: Partial<Answers>;
  blocked?: boolean;
  children: React.ReactNode;
};

/** A page behind "Your sizes". Save goes back, and a failed save keeps the answers. */
function SavePage({ title, text, changes, blocked, children }: SavePageProps) {
  const save = useSavePreferences();
  const submit = async () => {
    try {
      await save.mutateAsync(changes);
      goBack();
    } catch {
      // The banner explains it.
    }
  };
  return (
    <Screen
      title="Your sizes"
      onBack={goBack}
      footer={
        <Button
          label="Save"
          disabled={blocked}
          loading={save.isPending}
          onPress={() => void submit()}
        />
      }
    >
      <Heading title={title} text={text} />
      {children}
      <ProblemBanner problem={save.error} />
    </Screen>
  );
}

function UnknownPage() {
  return (
    <Screen title="Your sizes" onBack={goBack} footer={<Button label="Go back" onPress={goBack} />}>
      <Heading title="This page does not exist" text="Please choose a group from the list." />
    </Screen>
  );
}

const styles = StyleSheet.create({ cards: { gap: space[12] } });
