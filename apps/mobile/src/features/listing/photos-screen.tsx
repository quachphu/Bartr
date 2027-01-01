import { radius, space } from '@bartr/design-tokens';
import { CameraView } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import type { PhotoPart } from '@/lib/backend';
import { changeDraft, useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { pickPhotos } from '@/lib/pick-photos';
import { useAddPhotos } from '@/lib/queries';
import { isDark, useCameraAccess } from '@/lib/use-camera';
import { useTheme } from '@/theme/use-theme';

const steps = ['front', 'back', 'label'] as const;
type Step = (typeof steps)[number];
const names: Record<Step, string> = { front: 'Front', back: 'Back', label: 'Label' };
const hints: Record<PhotoPart, string> = {
  front: 'Please place the whole item inside the frame',
  back: 'Please photograph the back of the item',
  label: 'The label shows the size and the material',
  damage: 'Please show the damage clearly',
  more: 'Please show a detail of the item',
};

/** Figma 4.02, 4.21 and 4.03. With `only`, the camera takes one photo and returns to the form. */
export function PhotosScreen({ only }: { only?: PhotoPart }) {
  const { photos, wantsAi } = useDraft();
  const has = (step: Step) => photos.some(({ part }) => part === step);
  const [step, setStep] = useState<Step>(() => steps.find((one) => !has(one)) ?? 'front');
  const part = only ?? step;
  const access = useCameraAccess();
  const add = useAddPhotos();
  const [dark, setDark] = useState<string>();

  const openNext = () => {
    if (only === 'label' && wantsAi) router.replace('/new-item/reading');
    else if (only) goBack();
    else if (step === 'label') router.push(wantsAi ? '/new-item/reading' : '/new-item/details');
    else setStep(step === 'front' ? 'back' : 'label');
  };
  const keep = (uri: string) => {
    setDark(undefined);
    add.mutate([{ part, uri }], { onSuccess: openNext });
  };
  const choose = async () => {
    const [uri] = await pickPhotos(1);
    if (uri) keep(uri);
  };
  const title = only ? 'Add a photo' : `Photo ${String(steps.indexOf(step) + 1)} of 3`;

  if (access === 'off') {
    return (
      <Screen
        title={title}
        onClose={goBack}
        footer={
          <>
            <ProblemBanner problem={add.error} />
            {Platform.OS !== 'web' && (
              <Button label="Open settings" onPress={() => void Linking.openSettings()} />
            )}
            <Button
              look="secondary"
              label="Choose from my photos"
              loading={add.isPending}
              onPress={() => void choose()}
            />
          </>
        }
      >
        <EmptyState
          icon="camera"
          title="BARTR has no access to the camera"
          text="You can allow access in your phone settings, or choose photos you already have."
        />
        <AppText style={styles.centered}>{hints[part]}</AppText>
        {!only && <Steps step={step} has={has} onChoose={setStep} />}
      </Screen>
    );
  }

  return (
    <Camera
      title={title}
      hint={hints[part]}
      ready={access === 'on'}
      busy={add.isPending}
      problem={add.error}
      onTaken={(uri, isTooDark) => (isTooDark ? setDark(uri) : keep(uri))}
      onLibrary={() => void choose()}
      steps={only ? null : <Steps onCamera step={step} has={has} onChoose={setStep} />}
      skip={
        only ? undefined : step === 'label' ? (
          <SideButton icon="tag" label="No label" onPress={() => router.push('/new-item/label')} />
        ) : has('front') ? (
          <SideButton icon="chevronRight" label="Skip" onPress={openNext} />
        ) : undefined
      }
    >
      <Sheet
        visible={dark !== undefined}
        title="This photo may be too dark"
        text="More light may help. You may also keep this photo."
        onClose={() => setDark(undefined)}
      >
        <Button label="Take a new photo" onPress={() => setDark(undefined)} />
        <Button look="secondary" label="Keep this photo" onPress={() => dark && keep(dark)} />
      </Sheet>
    </Camera>
  );
}

type CameraProps = {
  title: string;
  hint: string;
  ready: boolean;
  busy: boolean;
  problem: unknown;
  onTaken: (uri: string, isTooDark: boolean) => void;
  onLibrary: () => void;
  steps: React.ReactNode;
  skip: React.ReactNode;
  children: React.ReactNode;
};

function Camera(props: CameraProps) {
  const { title, hint, ready, busy, problem, onTaken, onLibrary, steps: chips, skip } = props;
  const theme = useTheme();
  const camera = useRef<CameraView>(null);
  const [light, setLight] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<unknown>();
  const off = !open || busy;
  const take = async () => {
    setFailed(undefined);
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9, exif: true });
      if (photo) onTaken(photo.uri, isDark(photo.exif));
    } catch (error) {
      setFailed(error);
    }
  };
  return (
    <View style={[styles.fill, { backgroundColor: theme.bgCamera }]}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill}>
        <View style={styles.bar}>
          <IconButton on="camera" label="Close" icon="close" onPress={goBack} />
          <AppText
            heading
            kind="bodyStrong"
            color="textOnPhoto"
            maxFontSizeMultiplier={1.6}
            style={[styles.fill, styles.centered]}
          >
            {title}
          </AppText>
          <IconButton
            on="camera"
            label={light ? 'Turn off the camera light' : 'Turn on the camera light'}
            icon="flash"
            onPress={() => setLight(!light)}
          />
        </View>
        <View style={styles.view}>
          {ready && (
            <CameraView
              ref={camera}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={light}
              onCameraReady={() => setOpen(true)}
            />
          )}
          <View aria-hidden style={[styles.frame, { borderColor: theme.textOnPhoto }]} />
          {!open && <ActivityIndicator size="large" color={theme.textOnPhoto} />}
          {light && (
            <View
              accessible
              accessibilityLiveRegion="polite"
              style={[styles.note, { backgroundColor: theme.bgCamera }]}
            >
              <AppText kind="bodySm" color="textOnPhoto">
                The camera light is on
              </AppText>
            </View>
          )}
        </View>
        <View style={styles.below}>
          <ProblemBanner problem={problem ?? failed} />
          <AppText
            color="textOnPhoto"
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={2}
            style={styles.centered}
          >
            {hint}
          </AppText>
          {chips}
          <View style={styles.controls}>
            <SideButton icon="image" label="Library" onPress={onLibrary} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Take photo"
              aria-disabled={off}
              aria-busy={busy}
              disabled={off}
              onPress={() => void take()}
              style={({ pressed }) => [
                styles.shutter,
                { borderColor: theme.textOnPhoto },
                (pressed || off) && styles.faded,
              ]}
            >
              <View style={[styles.shutterInside, { backgroundColor: theme.textOnPhoto }]} />
            </Pressable>
            {skip ?? <View style={styles.side} />}
          </View>
        </View>
      </SafeAreaView>
      {props.children}
    </View>
  );
}

type SideButtonProps = {
  icon: 'image' | 'tag' | 'chevronRight';
  label: string;
  onPress: () => void;
};
function SideButton({ icon, label, onPress }: SideButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.side, pressed && styles.faded]}
    >
      <Icon name={icon} color="textOnPhoto" />
      <AppText kind="bodySm" color="textOnPhoto" maxFontSizeMultiplier={1.3}>
        {label}
      </AppText>
    </Pressable>
  );
}

type StepsProps = {
  step: Step;
  has: (step: Step) => boolean;
  onChoose: (step: Step) => void;
  onCamera?: boolean;
};
function Steps({ step, has, onChoose, onCamera = false }: StepsProps) {
  const theme = useTheme();
  const color = onCamera ? 'textOnPhoto' : 'textPrimary';
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Photo" style={styles.chips}>
      {steps.map((one) => {
        const done = has(one);
        return (
          <Pressable
            key={one}
            accessibilityRole="radio"
            accessibilityLabel={done ? `${names[one]}, done` : names[one]}
            aria-checked={one === step}
            onPress={() => onChoose(one)}
            style={[
              styles.chip,
              { borderColor: theme[color] },
              one === step ? styles.current : !done && styles.stillOpen,
            ]}
          >
            {done && <Icon name="check" size={16} color={color} />}
            <AppText kind="label" color={color} maxFontSizeMultiplier={1.6}>
              {names[one]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The student decided against AI for this listing, or AI could not help. */
export function fillInMyself(): void {
  changeDraft({ wantsAi: false });
  router.replace('/new-item/details');
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space[8] },
  view: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  frame: {
    position: 'absolute',
    top: space[24],
    bottom: space[24],
    left: space[32],
    right: space[32],
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.md,
  },
  note: {
    position: 'absolute',
    bottom: space[40],
    paddingVertical: space[8],
    paddingHorizontal: space[16],
    borderRadius: radius.full,
  },
  below: { gap: space[16], paddingVertical: space[16], paddingHorizontal: space[20] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[8] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    minHeight: 48,
    paddingHorizontal: space[16],
    borderWidth: 1,
    borderRadius: radius.full,
  },
  current: { borderWidth: 2 },
  stillOpen: { borderStyle: 'dashed' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: 80, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: space[4] },
  shutter: {
    width: 76,
    height: 76,
    padding: space[4],
    borderWidth: 3,
    borderRadius: radius.full,
  },
  shutterInside: { flex: 1, borderRadius: radius.full },
  faded: { opacity: 0.5 },
});
