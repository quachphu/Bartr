import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import type { EarningsSetup } from '@/lib/backend';
import { useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { missingDetails, missingWay } from '@/lib/item-draft';
import { useAccount, useMoneyAndBank, useStart } from '@/lib/queries';

import { CheckingScreen } from './checking-screen';
import { EarningsGate, title } from './earnings-gate';
import { questionWords } from './question-words';
import { StripePageButton } from './stripe-page-button';

const openForm = () => router.push('/earnings/form');
const contact = () => router.push('/help/contact');

/** Figma 15.14 to 15.35: one address, and the state from Stripe decides what it shows. */
export function SetupScreen() {
  return (
    <EarningsGate>
      {(setup) => {
        switch (setup.state) {
          case 'not_started':
            return <Start />;
          case 'not_finished':
            return <NotFinished />;
          case 'checking':
            return <CheckingScreen since={setup.checking_at} />;
          case 'ready':
            return <Ready />;
          case 'action_needed':
            return <ActionNeeded setup={setup} />;
          case 'paused':
            return <Paused />;
          case 'not_available':
            return <NotAvailable />;
        }
      }}
    </EarningsGate>
  );
}

/** Figma 15.14. */
function Start() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Begin" onPress={() => router.push('/earnings/name')} />
          <Button look="quiet" label="Do it later" onPress={goBack} />
        </>
      }
    >
      <Heading
        title="Set up your earnings"
        text="Needed before your first sale or loan. You do it once, and you stay in BARTR. It takes about 5 minutes."
      />
      <InfoRow icon="phone" title="Confirm your phone number" text="Stripe sends you a code" />
      <InfoRow
        icon="edit"
        title="Answer a few short steps"
        text="Name, address, SSN or ITIN, bank account"
      />
      <InfoRow
        icon="clock"
        title="Stripe checks your details"
        text="Often a few minutes, sometimes some days"
      />
      <InfoRow
        icon="lock"
        title="Please have your SSN or ITIN ready"
        text="Stripe may ask for it. BARTR does not receive it."
      />
      <Button
        underlined
        look="quiet"
        label="I study here from another country"
        onPress={() => router.push('/earnings/country')}
      />
    </Screen>
  );
}

/** Figma 15.20. */
function NotFinished() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={<Button label="Continue the setup" onPress={openForm} />}
    >
      <EmptyState
        icon="edit"
        title="Your earnings setup is not finished"
        text="You can continue at any time. Buying, borrowing, giving away and swapping without cash still work."
      />
    </Screen>
  );
}

/** Figma 15.26. */
function Ready() {
  const account = useAccount().data;
  const bank = useMoneyAndBank().data?.bank;
  return (
    <Screen title={title} onBack={goBack} footer={<NextItem />}>
      <Heading title="Ready to earn" text="Stripe can pay you. Nothing is missing." />
      {account && (
        <InfoRow
          icon="user"
          title="Legal name"
          text={`${account.first_name} ${account.last_name}`}
        />
      )}
      <InfoRow
        icon="building"
        title={bank ? `${bank.name}, ending ${bank.last4}` : 'Bank account'}
        text="Stripe stores your bank account. BARTR never sees the full number or your bank password."
      />
      <View>
        <LinkRow icon="card" title="Go to my payments" onPress={() => router.push('/payments')} />
        <LinkRow
          icon="info"
          title="How earnings work"
          onPress={() => router.push('/payments/how')}
        />
      </View>
      <StripePageButton label="Change my bank account" />
      <AppText kind="bodySm" color="textSecondary">
        After a change, withdrawals wait some days for your safety.
      </AppText>
    </Screen>
  );
}

/** Who came from a listing goes back to it. */
function NextItem() {
  const draft = useDraft();
  const isWaiting =
    draft.way === 'sell' && missingDetails(draft).length + missingWay(draft).length === 0;
  return isWaiting ? (
    <Button
      label="Continue my listing"
      onPress={() => router.dismissTo(draft.itemId ? '/new-item/sell' : '/new-item/preview')}
    />
  ) : (
    <Button label="List an item" onPress={() => router.dismissTo('/list')} />
  );
}

/** Figma 15.17: the first moment after the setup. */
export function ReadyScreen() {
  const canLend = useStart().data?.switches.borrowing === true;
  return (
    <Screen onClose={() => router.dismissTo('/profile')} footer={<NextItem />}>
      <EmptyState
        icon="check"
        title="You are ready to earn"
        text={`You can now publish items to sell${canLend ? ' and to lend' : ''}.`}
      />
    </Screen>
  );
}

/** Figma 15.29 and 15.30. With one open question, its name is the title. */
function ActionNeeded({ setup: { asks, deadline } }: { setup: EarningsSetup }) {
  const photoOnly = asks.length === 1 && asks[0] === 'photo_id';
  const count =
    asks.length === 1 ? 'one more detail' : asks.length === 2 ? 'two more details' : 'more details';
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label={photoOnly ? 'Take the photo' : 'Continue'} onPress={openForm} />
          <Button look="quiet" label="Get help" onPress={contact} />
        </>
      }
    >
      <Heading
        title={`Action needed: ${photoOnly ? 'a photo of your ID' : count}`}
        text="Stripe asks for more. Accepted exchanges continue. Your listings for sale are hidden until this is done, not deleted."
      />
      {asks.map((question) => (
        <InfoRow key={question} {...questionWords[question]} />
      ))}
      <Banner
        tone="warning"
        title={
          deadline
            ? `Please complete this before ${new Date(deadline).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`
            : 'Please complete this soon'
        }
        text="If these details stay missing, withdrawals can pause. Your earnings stay yours."
      />
    </Screen>
  );
}

/** Figma 15.31. */
function Paused() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Try again" onPress={openForm} />
          <Button look="secondary" label="Contact our team" onPress={contact} />
        </>
      }
    >
      <Heading
        title="Your earnings setup is paused"
        text="Stripe could not check your details. New sales, loans and withdrawals wait."
      />
      <InfoRow
        icon="lock"
        title="Your earnings stay yours"
        text="You can still buy, borrow, give away and swap without cash."
      />
      <InfoRow
        icon="refresh"
        title="Please try once more"
        text="Check your name, or use another document."
      />
      <InfoRow
        icon="help"
        title="Our team can help you"
        text="We explain the reason and the next step."
      />
    </Screen>
  );
}

/** Figma 15.35. */
function NotAvailable() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Go to Home" onPress={() => router.dismissTo('/home')} />
          <Button look="secondary" label="Contact our team" onPress={contact} />
        </>
      }
    >
      <Heading
        title="Earning is not available for you yet"
        text="Stripe cannot open an account with these details. We are sorry. You can still use BARTR."
      />
      <InfoRow
        icon="checkCircle"
        title="What still works"
        text="Buying, borrowing, giving away, and swapping without cash."
      />
      <AppText kind="bodySm" color="textSecondary">
        Money that you earned before stays yours.
      </AppText>
    </Screen>
  );
}
