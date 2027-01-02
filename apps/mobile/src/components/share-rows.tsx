import { useMutation } from '@tanstack/react-query';

import { copyItemLink, shareItem } from '@/lib/share-item';

import { Banner } from './banner';
import { LinkRow } from './list-row';

type ShareRowsProps = { id: string; title: string };

/** The two ways to send the link of an item. Both work without a connection. */
export function ShareRows({ id, title }: ShareRowsProps) {
  const copy = useMutation({ networkMode: 'always', mutationFn: () => copyItemLink(id) });
  const share = useMutation({ networkMode: 'always', mutationFn: () => shareItem(id, title) });
  return (
    <>
      <LinkRow
        icon={copy.isSuccess ? 'check' : 'share'}
        title={copy.isSuccess ? 'The link is copied' : 'Copy the link'}
        onPress={() => copy.mutate()}
      />
      <LinkRow icon="more" title="Share in another app" onPress={() => share.mutate()} />
      {(copy.error ?? share.error) && (
        <Banner
          tone="warning"
          title="Your phone could not do this"
          text="Please try the other way."
        />
      )}
    </>
  );
}
