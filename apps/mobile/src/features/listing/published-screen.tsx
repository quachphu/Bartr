import { useState } from 'react';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { Screen } from '@/components/screen';
import { ShareSheet } from '@/components/share-sheet';
import type { Way } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { useItem } from '@/lib/queries';

const words: Record<Way, { title: string; text: string }> = {
  sell: {
    title: 'Your listing is published',
    text: 'Thank you. We will inform you about every offer, and you decide whom to accept.',
  },
  swap: {
    title: 'Your listing is published',
    text: 'Thank you. Students on your campus can see it now.',
  },
  borrow: {
    title: 'Your listing is published',
    text: 'Thank you. We will inform you about every request, and you decide who may borrow it.',
  },
  gift: {
    title: 'Your gift is published',
    text: 'Thank you. Students on your campus can see it now, and you choose who receives it.',
  },
};

/** Figma 4.10, 4.44, 4.47 and 4.50. */
export function PublishedScreen({ way, id }: { way: Way; id?: string }) {
  return (
    <Screen
      onClose={() => enter('/home')}
      footer={
        <>
          <Button label="List another item" onPress={() => enter('/list')} />
          {id && <ShareButton id={id} />}
          <Button look="quiet" label="Go to Home" onPress={() => enter('/home')} />
        </>
      }
    >
      <Heading done="check" {...words[way]} />
    </Screen>
  );
}

function ShareButton({ id }: { id: string }) {
  const item = useItem(id).data;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        look="secondary"
        label="Share this listing"
        loading={!item}
        onPress={() => setOpen(true)}
      />
      {item && <ShareSheet item={item} visible={open} onClose={() => setOpen(false)} />}
    </>
  );
}
