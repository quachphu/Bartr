import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { Screen } from '@/components/screen';
import { goBack } from '@/lib/go-back';

import { title } from './earnings-gate';

/** Figma 15.28. */
export function CountryScreen() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Continue" onPress={() => router.push('/earnings/name')} />
          <Button
            look="secondary"
            label="Contact our team"
            onPress={() => router.push('/help/contact')}
          />
        </>
      }
    >
      <Heading
        title="International students are welcome"
        text="Please check these points before you begin."
      />
      <InfoRow
        icon="building"
        title="A bank account in the United States"
        text="Payments are made in US dollars."
      />
      <InfoRow
        icon="card"
        title="An SSN or ITIN may be needed"
        text="Stripe may ask for one before you can earn."
      />
      <InfoRow
        icon="swap"
        title="If you have neither"
        text="You may not be able to earn yet. Buying, borrowing, giving away and swapping without cash still work."
      />
      <InfoRow
        icon="help"
        title="Questions about your visa"
        text="Regular selling can have rules. Please ask the international office of your school."
      />
    </Screen>
  );
}

/** Figma 15.57. The times are Stripe's own: docs/engineering/stripe-cases.md. */
export function TimesScreen() {
  return (
    <Screen title={title} onBack={goBack} footer={<Button label="I understand" onPress={goBack} />}>
      <Heading
        title="How long the check takes"
        text="Stripe decides. BARTR cannot make it faster."
      />
      <InfoRow icon="clock" title="Often: a few minutes" text="Stripe checks by computer" />
      <InfoRow
        icon="card"
        title="With a photo of your ID: up to 1 day"
        text="Only when Stripe asks for it"
      />
      <InfoRow
        icon="user"
        title="With a person: 3 to 5 business days"
        text="We show this in your setup"
      />
      <InfoRow
        icon="chat"
        title="Longer than 5 business days"
        text="Please write to our team. We ask Stripe for you."
      />
      <InfoRow
        icon="calendar"
        title="Please do it before you need it"
        text="You can finish the setup today and sell later."
      />
    </Screen>
  );
}
