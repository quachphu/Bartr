import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { StepProgress } from '@/components/step-progress';
import type { Answers } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useSavePreferences } from '@/lib/queries';

import { preferenceSteps, type Opened, type PreferenceStep } from './steps';

type StepScreenProps = {
  step: PreferenceStep;
  title: string;
  text: string;
  /** What the main button saves. */
  changes: Partial<Answers>;
  next: Href;
  opened: Opened;
  children: ReactNode;
  mainLabel?: string;
  /** Steps that may stay empty can be skipped. */
  skipTo?: Href;
};

/** One question of the setup, or the same question again to change the answer. */
export function StepScreen(props: StepScreenProps) {
  const { step, title, text, changes, next, opened, children, skipTo } = props;
  const { mainLabel = 'Continue' } = props;
  const save = useSavePreferences();
  const changing = opened === 'change';

  const submit = async () => {
    try {
      await save.mutateAsync(changes);
    } catch {
      return; // The banner explains it, and the answers stay on the screen.
    }
    if (changing) goBack();
    else router.push(next);
  };

  return (
    <Screen
      title="Your preferences"
      onBack={goBack}
      footer={
        <>
          <Button
            label={changing ? 'Save' : mainLabel}
            loading={save.isPending}
            onPress={() => void submit()}
          />
          {!changing && skipTo && (
            <Button look="quiet" label="Skip this step" onPress={() => router.push(skipTo)} />
          )}
        </>
      }
    >
      {!changing && (
        <StepProgress step={preferenceSteps.indexOf(step) + 1} of={preferenceSteps.length} />
      )}
      <Heading title={title} text={text} />
      {children}
      <ProblemBanner problem={save.error} />
    </Screen>
  );
}
