import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { useDraft } from '@/lib/draft-store';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { hasContent } from '@/lib/item-draft';
import { listWords } from '@/lib/item-words';
import { usePublish } from '@/lib/queries';

type FormScreenProps = {
  title: string;
  /** What is still missing, in words that fit after "Please add". */
  missing: readonly string[];
  next: string;
  onNext: () => void;
  /** The first page is closed, and the draft stays. Later pages go one step back. */
  first?: boolean;
  children: ReactNode;
};

/** A page of the listing form. A published item has "Save changes" instead of the next step. */
export function FormScreen(props: FormScreenProps) {
  const { title, missing, next, onNext, first = false, children } = props;
  const draft = useDraft();
  const [opened] = useState(draft);
  const [asks, setAsks] = useState(false);
  const save = usePublish();
  const { itemId } = draft;
  const changes = itemId !== undefined;
  const hasChanged = opened !== draft;

  const leave = () => {
    if (changes ? hasChanged : first && hasContent(draft)) setAsks(true);
    else goBack();
  };
  const close = () => setAsks(false);
  const main = () =>
    changes
      ? save.mutate(undefined, { onSuccess: () => router.dismissTo(`/my-items/${itemId}`) })
      : onNext();

  return (
    <Screen
      title={title}
      {...(first && !changes ? { onClose: leave } : { onBack: leave })}
      footer={
        <>
          <ProblemBanner problem={save.error} />
          {missing.length > 0 && (
            <AppText kind="bodySm" color="textSecondary" accessibilityLiveRegion="polite">
              {`Please add ${listWords(missing)} to continue.`}
            </AppText>
          )}
          <Button
            label={changes ? 'Save changes' : next}
            disabled={missing.length > 0 || (changes && !hasChanged)}
            loading={save.isPending}
            onPress={main}
          />
        </>
      }
    >
      {children}
      <Sheet
        visible={asks && !changes}
        title="Would you like to save this draft?"
        text="Your photos and details are saved on this phone. You can continue at any time in My items."
        onClose={close}
      >
        <Button label="Save and close" onPress={() => enter('/home')} />
        <Button
          look="secondary"
          label="Take new photos"
          onPress={() => {
            close();
            router.push('/new-item/photos');
          }}
        />
        <Button look="quiet" label="Continue editing" onPress={close} />
      </Sheet>
      <ConfirmDialog
        visible={asks && changes}
        title="Leave without saving?"
        text="Your listing stays as it was before."
        confirm="Leave without saving"
        cancel="Continue editing"
        onConfirm={() => {
          close();
          goBack();
        }}
        onCancel={close}
      />
    </Screen>
  );
}
