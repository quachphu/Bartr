import { router } from 'expo-router';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { useEarnings } from '@/lib/queries';

/** Nobody finds out at the last step that Stripe needs something first. */
export function SetupNote({ before }: { before: string }) {
  const setup = useEarnings().data?.state;
  if (setup === undefined || setup === 'ready') return null;
  return (
    <>
      <Banner
        tone="info"
        title={`One short setup before ${before}`}
        text="Stripe checks who receives the money. What you wrote here is saved."
      />
      <Button
        look="secondary"
        label="Set up your earnings"
        onPress={() => router.push('/earnings')}
      />
    </>
  );
}
