import { radius } from '@bartr/design-tokens';
import {
  ConnectAccountOnboarding,
  ConnectComponentsProvider,
  loadConnectAndInitialize,
} from '@stripe/stripe-react-native';
import { useState } from 'react';

import { BackendError, openEarningsForm } from '@/lib/backend';
import { useTheme } from '@/theme/use-theme';

import { title } from './earnings-gate';

export type StripeFormProps = { onExit: () => void; onProblem: (problem: unknown) => void };

/**
 * Stripe asks the questions, inside BARTR and in our colors. It shows only what is still open, and asks for
 * everything at once, so a second check is rare. What the student types never reaches our code.
 */
export function StripeForm({ onExit, onProblem }: StripeFormProps) {
  const theme = useTheme();
  const [connect] = useState(() =>
    loadConnectAndInitialize({
      publishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
      fetchClientSecret: async () => {
        try {
          return await openEarningsForm();
        } catch (problem) {
          onProblem(problem);
          throw problem;
        }
      },
      appearance: {
        variables: {
          colorPrimary: theme.actionPrimary,
          colorBackground: theme.bgPrimary,
          colorText: theme.textPrimary,
          colorSecondaryText: theme.textSecondary,
          colorDanger: theme.statusErrorText,
          buttonPrimaryColorText: theme.textInverse,
          borderRadius: `${String(radius.sm)}px`,
        },
      },
    }),
  );
  return (
    <ConnectComponentsProvider connectInstance={connect}>
      <ConnectAccountOnboarding
        title={title}
        collectionOptions={{ fields: 'eventually_due' }}
        onExit={onExit}
        onLoadError={({ error }) =>
          onProblem(
            new BackendError(error.type === 'api_connection_error' ? 'offline' : 'stripe_away'),
          )
        }
      />
    </ConnectComponentsProvider>
  );
}
