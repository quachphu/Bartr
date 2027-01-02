import { useState } from 'react';
import { View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { sendImageRequest } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { newKey } from '@/lib/new-key';
import { useCaseAction } from '@/lib/queries';

/** Figma 17.40. The law asks for this form, also for people without an account. */
export function ImageScreen() {
  const [key] = useState(newKey);
  const [where, setWhere] = useState('');
  const [contact, setContact] = useState('');
  const [mayBeMinor, setMinor] = useState(false);
  const [isTrue, setTrue] = useState(false);
  const [signature, setSignature] = useState('');
  const send = useCaseAction(() =>
    sendImageRequest(key, { where, contact, mayBeMinor, signature, isTrue }),
  );
  if (send.data) {
    return (
      <Screen
        onClose={() => enter('/home')}
        footer={<Button label="Done" onPress={() => enter('/home')} />}
      >
        <Heading
          done="check"
          title="Thank you for telling us"
          text={`Your reference number is ${send.data.number}. We look at these requests before all others, and write to you with the contact you gave us.`}
        />
      </Screen>
    );
  }
  const isReady =
    isTrue && where.trim() !== '' && contact.trim().length > 2 && signature.trim().length > 1;
  return (
    <Screen
      title="Private image"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send my request"
            disabled={!isReady}
            loading={send.isPending}
            onPress={() => send.mutate(undefined)}
          />
        </>
      }
    >
      <Heading
        title="We are here to support you"
        text="If BARTR shows a private image of you without your consent, please tell us. This includes images made with AI."
      />
      <Banner
        tone="info"
        title="Please do not send us the image"
        text="A link, an item name or a short description is enough."
      />
      <TextField
        label="Where is the image?"
        placeholder="For example: a photo in a chat with a student"
        maxLength={2000}
        value={where}
        onChangeText={setWhere}
      />
      <TextField
        label="How can we reach you?"
        help="An email address or a phone number."
        maxLength={200}
        autoCapitalize="none"
        value={contact}
        onChangeText={setContact}
      />
      <View>
        <CheckboxRow
          label="The person in the image may be under 18"
          checked={mayBeMinor}
          onChange={setMinor}
        />
        <CheckboxRow
          label="I believe in good faith that the image was shared without consent"
          checked={isTrue}
          onChange={setTrue}
        />
      </View>
      <TextField
        label="Your signature"
        help="Please type your full name."
        maxLength={100}
        autoComplete="name"
        value={signature}
        onChangeText={setSignature}
      />
    </Screen>
  );
}
