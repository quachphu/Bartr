import { useQuery } from '@tanstack/react-query';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { openEarningsForm } from '@/lib/backend';

import type { StripeFormProps } from './stripe-form';

/**
 * Only for our checks in Chrome: Stripe's form exists only on a phone. It asks our server for the secret like
 * the real one, and has no fields. Never a part of the phone app: `.web.tsx` files are not in its bundle.
 */
export function StripeForm({ onExit, onProblem }: StripeFormProps) {
  const secret = useQuery({
    queryKey: ['practice-form'],
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      try {
        return await openEarningsForm();
      } catch (problem) {
        onProblem(problem);
        throw problem;
      }
    },
  });
  if (!secret.data) return null;
  return (
    <>
      <Banner
        tone="info"
        title="Practice window"
        text="On a phone, Stripe’s own form opens here."
      />
      <Button label="Close the form" onPress={onExit} />
    </>
  );
}
