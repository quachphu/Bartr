import { contactEmail } from '@bartr/content';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';

import { writeToUs } from '@/lib/contact';
import { useMe } from '@/lib/queries';

import { Banner } from './banner';
import { LinkRow } from './list-row';

/** A student writes inside the app. A guest writes an email, because we have no other way to answer. */
export function TeamRow() {
  const isMember = useMe().data?.state === 'active';
  const write = useMutation({
    networkMode: 'always',
    mutationFn: () => writeToUs('A question about BARTR'),
  });
  return (
    <>
      <LinkRow
        icon="mail"
        title="Contact our team"
        onPress={() => (isMember ? router.push('/help/contact') : write.mutate())}
      />
      {write.data === false && (
        <Banner
          tone="warning"
          title="We could not open your mail app"
          text={`Please write to ${contactEmail}.`}
        />
      )}
    </>
  );
}
