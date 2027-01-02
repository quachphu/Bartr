import { QueryClientProvider } from '@tanstack/react-query';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  type ErrorBoundaryProps,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { UpdateGate } from '@/components/update-gate';
import { AccountDraftProvider } from '@/features/account/account-draft';
import { useIsDark, useLook } from '@/lib/look';
import { createQueryClient } from '@/lib/queries';
import { useAppFonts } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

// The start picture stays until the fonts are ready, so the words never jump.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [client] = useState(createQueryClient);
  const ready = useAppFonts();
  const theme = useTheme();
  const isDark = useIsDark();
  const { stillScreens } = useLook();
  const base = isDark ? DarkTheme : DefaultTheme;
  const navigation = {
    ...base,
    colors: { ...base.colors, background: theme.bgPrimary, card: theme.bgPrimary },
  };
  if (!ready) return null;
  SplashScreen.hide();

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={client}>
        <AccountDraftProvider>
          <ThemeProvider value={navigation}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <UpdateGate>
              <Stack
                screenOptions={{ headerShown: false, animation: stillScreens ? 'none' : 'default' }}
              />
            </UpdateGate>
          </ThemeProvider>
        </AccountDraftProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** A mistake in our code shows a way to continue, never a white screen. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <Screen>
        <EmptyState
          icon="alert"
          title="Something went wrong"
          text="Your account is safe. Please try again."
          action="Try again"
          onAction={() => void retry()}
        />
      </Screen>
    </SafeAreaProvider>
  );
}
