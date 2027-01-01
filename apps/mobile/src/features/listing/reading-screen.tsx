import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { codeOf } from '@/lib/backend';
import { changeDraft, photoSource, useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { applyAi } from '@/lib/item-draft';
import { useAiDraft } from '@/lib/queries';
import { useSecondsUntil } from '@/lib/use-clock';
import { useTheme } from '@/theme/use-theme';

import { fillInMyself } from './photos-screen';
import { partNames } from './photo-row';

const patienceMs = 12_000;

/** Figma 4.04, 4.14 and 4.15. The form by hand is always one press away. */
export function ReadingScreen() {
  const theme = useTheme();
  const draft = useDraft();
  const ai = useAiDraft(draft);
  const [late, setLate] = useState(() => Date.now() + patienceMs);
  const isLate = useSecondsUntil(late) === 0 && ai.isFetching;
  const noItem = ai.error !== null && !ai.isFetching && codeOf(ai.error) === 'no_single_item';
  const canTryAgain = ai.error !== null && !noItem && !finalCodes.includes(codeOf(ai.error));

  const view = () => {
    if (ai.data) changeDraft(applyAi(draft, ai.data));
    router.replace('/new-item/details');
  };
  const wait = () => setLate(Date.now() + patienceMs);

  return (
    <Screen
      title="New listing"
      onBack={goBack}
      footer={
        <>
          {noItem ? (
            <Button
              label="Take a new photo"
              onPress={() => router.replace('/new-item/photos?only=front')}
            />
          ) : canTryAgain ? (
            <Button
              label="Try again"
              loading={ai.isFetching}
              onPress={() => {
                wait();
                void ai.refetch();
              }}
            />
          ) : isLate ? (
            <Button label="Continue waiting" onPress={wait} />
          ) : ai.error ? null : (
            <Button label="View the draft" disabled={!ai.data} onPress={view} />
          )}
          <Button
            look={noItem || isLate || ai.error ? 'secondary' : 'quiet'}
            label="Fill in the details myself"
            onPress={fillInMyself}
          />
        </>
      }
    >
      <View style={styles.photos}>
        {draft.photos.map((photo) => (
          <View key={photo.file ?? photo.id} style={styles.photo}>
            <Photo source={{ uri: photoSource(photo) }} shape={1} />
            <AppText kind="caption" color="textSecondary" style={styles.centered}>
              {partNames[photo.part]}
            </AppText>
          </View>
        ))}
      </View>
      {noItem ? (
        <Heading
          title="We could not recognize a single item"
          text="Please take a photo of one piece of clothing, or fill in the details yourself."
        />
      ) : ai.error && !ai.isFetching ? (
        <ProblemBanner problem={ai.error} />
      ) : ai.data ? (
        <Heading
          title="Your draft is ready"
          text="Please look at every field before you continue."
        />
      ) : (
        <>
          <Heading
            title="Reading your photos"
            text="This takes a few seconds. You will be able to review and change every field."
          />
          {isLate ? (
            <Banner
              tone="info"
              title="This is taking longer than usual"
              text="Your photos are saved. You may wait or fill in the details yourself."
            />
          ) : (
            <ActivityIndicator
              accessibilityLabel="Loading"
              size="large"
              color={theme.textSecondary}
            />
          )}
        </>
      )}
      {['Title', 'Type', 'Size', 'Color'].map((name) => {
        const value = ai.data?.[name.toLowerCase() as 'title' | 'type' | 'size' | 'color'];
        if (ai.error) return null;
        return (
          <View key={name} style={styles.field}>
            <AppText kind="label">{name}</AppText>
            <View style={[styles.box, { borderColor: theme.borderStitch }]}>
              {ai.data ? (
                <AppText>{value ?? 'Not found'}</AppText>
              ) : (
                <View style={[styles.bone, { backgroundColor: theme.bgTertiary }]} />
              )}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

/** A second try today gives the same answer. */
const finalCodes = ['ai_limit', 'ai_off', 'ai_not_allowed'];

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', gap: space[12] },
  photo: { flex: 1, maxWidth: 112, gap: space[4] },
  centered: { textAlign: 'center' },
  field: { gap: space[8] },
  box: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.sm,
  },
  bone: { width: '60%', height: 16, borderRadius: radius.xs },
});
