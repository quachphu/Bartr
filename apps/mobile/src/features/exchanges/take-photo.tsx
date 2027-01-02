import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ProblemBanner } from '@/components/problem-banner';
import type { ItemCard } from '@/lib/backend';
import { photographItem } from '@/lib/private-photo';

/** Opens the camera and saves one photo of an item at the meetup. */
export function TakePhoto({ exchange, item }: { exchange: string; item: ItemCard }) {
  const client = useQueryClient();
  const take = useMutation({
    networkMode: 'always',
    mutationFn: () => photographItem(exchange, item.id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['exchanges', 'photos', exchange] }),
  });
  return (
    <>
      {take.data === 'off' && (
        <Banner
          tone="warning"
          title="BARTR has no access to the camera"
          text="Please allow the camera in the settings of your phone."
        />
      )}
      <ProblemBanner problem={take.error} />
      <Button
        small
        look="secondary"
        label={`Take a photo of “${item.title}”`}
        loading={take.isPending}
        onPress={() => take.mutate()}
      />
    </>
  );
}
