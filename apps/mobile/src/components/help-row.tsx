import { useState } from 'react';

import { contactEmail, writeToUs } from '@/lib/contact';

import { Banner } from './banner';
import { LinkRow } from './list-row';

type HelpRowProps = { title?: string; detail?: string; subject: string };

/** Opens the mail app with the subject filled in. Without a mail app, it shows the address. */
export function HelpRow({ title = 'Get help', detail, subject }: HelpRowProps) {
  const [failed, setFailed] = useState(false);
  const write = async () => setFailed(!(await writeToUs(subject)));
  return (
    <>
      <LinkRow icon="help" title={title} detail={detail} onPress={() => void write()} />
      {failed && <Banner tone="info" title="Please write to us" text={contactEmail} />}
    </>
  );
}
