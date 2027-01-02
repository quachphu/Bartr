import { websiteAddress } from '@bartr/content';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { neededUpdate } from '@/lib/app-version';
import { useStart } from '@/lib/queries';

import { Banner } from './banner';
import { EmptyState } from './empty-state';
import { Screen } from './screen';

/**
 * Figma 18.03. An app with a known security problem stops here, also when a link or an alert opened it.
 * Without an answer from our server the app continues, so a lost connection never locks anybody out.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const start = useStart().data;
  const update = start ? neededUpdate(start) : null;
  const open = useMutation({
    networkMode: 'always',
    mutationFn: () => Linking.openURL(update?.storeUrl ?? websiteAddress),
  });
  if (!update) return children;
  return (
    <Screen>
      <EmptyState
        icon="download"
        title="Please update BARTR"
        text="A new version is needed for secure payments and codes. Your data is not affected."
        action="Update BARTR"
        onAction={() => open.mutate()}
      />
      {open.error && (
        <Banner
          tone="warning"
          title="We could not open the store"
          text="Please open the app store of your phone and search for BARTR."
        />
      )}
    </Screen>
  );
}
