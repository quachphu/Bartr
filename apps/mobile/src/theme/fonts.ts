import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { LibreCaslonDisplay_400Regular } from '@expo-google-fonts/libre-caslon-display/400Regular';
import { LibreCaslonText_400Regular } from '@expo-google-fonts/libre-caslon-text/400Regular';
import { appText } from '@bartr/design-tokens';
import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';

/** The font files are inside the app. A phone never asks another server for them. */
const files = {
  libreCaslonDisplay400: LibreCaslonDisplay_400Regular,
  libreCaslonText400: LibreCaslonText_400Regular,
  hankenGrotesk400: HankenGrotesk_400Regular,
  hankenGrotesk500: HankenGrotesk_500Medium,
  hankenGrotesk600: HankenGrotesk_600SemiBold,
};

/** True when the fonts are ready, and also when they failed: plain letters are better than no app. */
export function useAppFonts(): boolean {
  const [loaded, problem] = useFonts(files);
  return loaded || problem !== null;
}

export type TextKind = keyof typeof appText;

/** Figma text styles as React Native styles. */
export const textStyles = Object.fromEntries(
  Object.entries(appText).map(([kind, style]) => [
    kind,
    {
      fontFamily: `${style.font}${style.weight}`,
      fontSize: style.size,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
    },
  ]),
) as Record<TextKind, TextStyle>;
