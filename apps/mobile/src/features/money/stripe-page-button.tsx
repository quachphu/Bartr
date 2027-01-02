import { useMutation } from '@tanstack/react-query';
import { Linking } from 'react-native';

import { Button } from '@/components/button';
import { ProblemBanner } from '@/components/problem-banner';
import { openStripePage } from '@/lib/backend';

type StripePageButtonProps = { label: string; look?: 'primary' | 'secondary' | 'quiet' };

/**
 * Opens the student's own page at Stripe in the browser of the phone. Stripe asks for its own sign-in there, so
 * somebody who only holds an unlocked phone cannot change the bank account.
 */
export function StripePageButton({ label, look = 'secondary' }: StripePageButtonProps) {
  const page = useMutation({
    mutationFn: async () => void (await Linking.openURL(await openStripePage())),
  });
  return (
    <>
      <ProblemBanner problem={page.error} />
      <Button look={look} label={label} loading={page.isPending} onPress={() => page.mutate()} />
    </>
  );
}
