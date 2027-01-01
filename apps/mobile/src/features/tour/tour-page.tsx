import { space, type IconName } from '@bartr/design-tokens';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { InfoRow } from '@/components/info-row';
import { OptionCard } from '@/components/option-card';
import { Photo } from '@/components/photo';
import { PriceRow } from '@/components/price-row';
import { Screen } from '@/components/screen';
import { StepProgress } from '@/components/step-progress';
import { Timeline } from '@/components/timeline';
import { feeOf, showMoney } from '@/lib/money';
import { useTheme } from '@/theme/use-theme';

import { Learned, Person, Stitched, TourItem, TryIt } from './tour-parts';
import { tourPages, type TourOptions, type TourPageId } from './tour-pages';

import blackDress from '../../../assets/photos/black-dress.jpg';
import brownLoafers from '../../../assets/photos/brown-loafers.jpg';
import camelCoat from '../../../assets/photos/camel-coat.jpg';
import campus from '../../../assets/photos/campus.jpg';
import denimJacket from '../../../assets/photos/denim-jacket.jpg';
import navyBlazer from '../../../assets/photos/navy-blazer.jpg';

type TourPageProps = {
  id: string;
  /** What the student chose on the page before, such as "48 hours" or "Eli". */
  detail?: string;
  options: TourOptions;
  onGo: (page: TourPageId, detail?: string) => void;
  onBack: () => void;
  onFinish: (next: 'join' | 'guest' | 'login') => void;
  /** A member repeats the tour from the profile and needs no account buttons at the end. */
  isMember?: boolean;
  /** An address that does not exist goes back to the start. */
  onLeave: () => void;
};

type Go = (detail?: string) => void;
type PageParts = { title: string; text: string; body: ReactNode; button: string; detail?: string };

const loanLengths = ['24 hours', '48 hours', '72 hours'];
const askers = [
  { name: 'Noor', text: 'Needs shoes for a new job' },
  { name: 'Eli', text: 'Needs them for a theater class' },
];
const example = { blazer: 2500, coat: 3800, rental: 400, value: 3000 };

export function TourPage(props: TourPageProps) {
  const { id, detail, options, onGo, onBack, onFinish, onLeave, isMember = false } = props;
  const page = tourPages(options).find((other) => other.id === id);
  if (!page) {
    return (
      <Screen footer={<Button label="Return to the start" onPress={onLeave} />}>
        <Heading title="This page does not exist" text="The tour starts on the first screen." />
      </Screen>
    );
  }
  if (page.id === 'end')
    return <TourEnd options={options} onFinish={onFinish} onBack={onBack} isMember={isMember} />;
  const { next } = page;
  const go: Go = (chosen) => next && onGo(next, chosen);
  const progress = <StepProgress step={page.step} of={page.of} />;
  if (page.id === 'question') {
    return <Question progress={progress} options={options} onDone={() => go()} onBack={onBack} />;
  }

  const parts = pageParts(page.id, options, detail, go);
  return (
    <Screen
      title="How BARTR works"
      onBack={onBack}
      footer={<Button label={parts.button} onPress={() => go(parts.detail)} />}
    >
      {progress}
      {page.id === 'meet' && <Photo source={campus} shape={362 / 104} corner="md" />}
      <Heading title={parts.title} text={parts.text} />
      {parts.body}
    </Screen>
  );
}

function pageParts(
  id: Exclude<TourPageId, 'question' | 'end'>,
  options: TourOptions,
  detail: string | undefined,
  go: Go,
): PageParts {
  const { prices, borrowing } = options;
  switch (id) {
    case 'ways':
      return waysPage(options);
    case 'list':
      return {
        ...listWords(options),
        button: 'Confirm the size',
        body: (
          <TryIt label="Please try it: select the stitched field">
            <TourItem
              photo={navyBlazer}
              title="Navy wool blazer"
              text="AI suggested the size. Please check the label and confirm it."
            />
            <View style={styles.field}>
              <AppText kind="label">Size</AppText>
              <Stitched label="Size M Check this" onPress={() => go()}>
                <AppText>{'M '}</AppText>
                <View style={styles.hint}>
                  <Icon name="needle" size={16} />
                  <AppText kind="captionStrong">Check this</AppText>
                </View>
              </Stitched>
            </View>
          </TryIt>
        ),
      };
    case 'list-done': {
      const fee = prices ? feeOf(example.blazer, prices.purchase) : 0;
      return {
        ...listWords(options),
        button: prices ? 'Next: how you earn' : 'Continue to swapping',
        body: (
          <>
            <Card>
              <TourItem
                photo={navyBlazer}
                title="Navy wool blazer"
                text="Size M, confirmed by you"
                strong={prices ? `${showMoney(example.blazer + fee)} in total` : undefined}
              />
              {prices && (
                <View>
                  <PriceRow
                    label="You receive"
                    note="The full price you set"
                    amount={showMoney(example.blazer)}
                  />
                  <PriceRow label="Service fee" note="Paid by the buyer" amount={showMoney(fee)} />
                </View>
              )}
            </Card>
            <Learned>
              Thank you. The stitched line becomes solid when you confirm a detail. Nothing is
              published before you approve it.
            </Learned>
          </>
        ),
      };
    }
    case 'earn':
      return {
        title: 'How you earn',
        text: borrowing
          ? 'Before your first sale or loan, you complete a short earnings setup with Stripe.'
          : 'Before your first sale, you complete a short earnings setup with Stripe.',
        button: 'Continue to buying',
        body: (
          <>
            <Timeline
              steps={[
                {
                  title: 'A student pays',
                  text: 'The payment is a card hold with Stripe',
                  state: 'done',
                },
                {
                  title: 'You meet and both confirm',
                  text: 'It is ready about 2 business days later',
                  state: 'done',
                },
                {
                  title: 'It is added to your earnings',
                  text: 'If no problem was reported',
                  state: 'now',
                },
                {
                  title: 'You withdraw it to your bank',
                  text: 'You see the withdrawal cost first',
                  state: 'next',
                },
              ]}
            />
            <Learned>
              {borrowing
                ? 'Buying, borrowing, giving away and swapping without cash need no setup. For the setup, Stripe may ask for an SSN or ITIN.'
                : 'Buying, giving away and swapping without cash need no setup. For the setup, Stripe may ask for an SSN or ITIN.'}
            </Learned>
          </>
        ),
      };
    case 'buy': {
      const total = prices ? example.coat + feeOf(example.coat, prices.purchase) : example.coat;
      return {
        ...buyWords,
        button: 'Show what is included',
        body: (
          <TryIt label="Please try it: select the price">
            <TourItem photo={camelCoat} title="Camel wool coat" text="Size S, from Priya" />
            <Stitched label={`Camel wool coat ${showMoney(total)}`} onPress={() => go()}>
              <AppText kind="titleMd">{showMoney(total)}</AppText>
              <Icon name="chevronRight" />
            </Stitched>
          </TryIt>
        ),
      };
    }
    case 'buy-done': {
      const fee = prices ? feeOf(example.coat, prices.purchase) : 0;
      return {
        ...buyWords,
        button: 'Continue to swapping',
        body: (
          <>
            <Card>
              <TourItem small photo={camelCoat} title="Camel wool coat" text="Size S, from Priya" />
              <View>
                <PriceRow
                  label="Item"
                  note="Priya receives the full amount"
                  amount={showMoney(example.coat)}
                />
                <PriceRow
                  label="Service fee"
                  note="Secure payment, support and refunds"
                  amount={showMoney(fee)}
                />
                <PriceRow total label="Total" amount={showMoney(example.coat + fee)} />
              </View>
            </Card>
            <Learned>
              Your payment is held securely by our payment partner. Priya is paid only after you
              check the coat and both of you confirm.
            </Learned>
          </>
        ),
      };
    }
    case 'swap':
      return {
        ...swapWords(options),
        button: 'Suggest this swap',
        body: (
          <>
            <SwapPair />
            <TryIt label="Please try it: send the suggestion">
              <AppText kind="bodySm" color="textSecondary">
                Jordan can accept, decline or suggest a change. You keep your blazer until you both
                confirm.
              </AppText>
            </TryIt>
          </>
        ),
      };
    case 'swap-done':
      return {
        ...swapWords(options),
        button: borrowing ? 'Continue to borrowing' : 'Continue to giving away',
        body: (
          <>
            <SwapPair />
            <Learned>
              Jordan accepted. At the meetup you both photograph and check both items, and then
              confirm with one code. Each item changes owner only at that moment.
            </Learned>
          </>
        ),
      };
    case 'borrow':
      return {
        ...borrowWords,
        button: 'Choose 24 hours',
        detail: loanLengths[0],
        body: (
          <TryIt label="Please try it: choose a length">
            <TourItem photo={blackDress} title="Black slip dress" text="From Ana, size S" />
            <ChipGroup
              single
              label="Length"
              options={loanLengths}
              selected={[]}
              onChange={([length]) => go(length)}
            />
          </TryIt>
        ),
      };
    case 'borrow-done': {
      const fee = prices?.loan ? feeOf(example.rental, prices.loan) : 0;
      const length = loanLengths.includes(detail ?? '') ? detail : loanLengths[0];
      return {
        ...borrowWords,
        button: 'Continue to giving away',
        body: (
          <>
            <Card>
              <TourItem
                small
                photo={blackDress}
                title="Black slip dress"
                text={`For ${String(length)}, from Ana`}
              />
              <View>
                <PriceRow label="Rental price" amount={showMoney(example.rental)} />
                <PriceRow label="Service fee" amount={showMoney(fee)} />
                <PriceRow
                  total
                  label="You pay at the pickup"
                  amount={showMoney(example.rental + fee)}
                />
                <PriceRow
                  hold
                  label="Card hold"
                  note="The item value. Not a charge"
                  amount={showMoney(example.value)}
                />
              </View>
            </Card>
            <Learned>
              Both of you take photos at the pickup and at the return. If there is a question later,
              a person compares them.
            </Learned>
          </>
        ),
      };
    }
    case 'give':
      return {
        ...giveWords,
        button: 'Choose Noor',
        detail: 'Noor',
        body: (
          <TryIt label="Please try it: choose a student">
            <TourItem small photo={brownLoafers} title="Brown loafers" text="2 students asked" />
            {askers.map(({ name, text }) => (
              <Person key={name} name={name} text={text} onPress={() => go(name)} />
            ))}
          </TryIt>
        ),
      };
    case 'give-done': {
      const name = detail === 'Eli' ? 'Eli' : 'Noor';
      return {
        ...giveWords,
        button: 'Continue to meeting safely',
        body: (
          <>
            <Card>
              <TourItem
                small
                photo={brownLoafers}
                title="Brown loafers"
                text={`Size 9, for ${name}`}
              />
              <Person name={name} text="Student" />
            </Card>
            <Learned>
              {`Thank you. ${name} will be informed, and the other student will receive a courteous message.`}
            </Learned>
          </>
        ),
      };
    }
    case 'meet':
      return {
        title: 'Meeting safely on campus',
        text: 'All exchanges take place in person at public campus locations.',
        button: 'Continue to a practice question',
        body: (
          <>
            <Timeline
              steps={[
                {
                  title: 'Agree on a place and a time',
                  text: 'You both choose from a list of public locations',
                  state: 'done',
                },
                {
                  title: 'Check the item together',
                  text: 'Please take the time you need',
                  state: 'done',
                },
                {
                  title: 'Confirm with one code',
                  text: 'One student shows it, the other one scans it',
                  state: 'now',
                },
                {
                  title: prices ? 'The payment is released' : 'The item changes owner',
                  text: 'Only after both of you confirm',
                  state: 'next',
                },
              ]}
            />
            <AppText kind="bodySm" color="textSecondary">
              {prices
                ? 'If you ever feel unsafe, you may leave at any time. You will receive a full refund and no penalty.'
                : 'If you ever feel unsafe, you may leave at any time. There is no penalty.'}
            </AppText>
          </>
        ),
      };
  }
}

const buyWords = {
  title: 'Buying an item',
  text: 'The price on every item is the total you pay. There are no additional charges at checkout.',
};
const borrowWords = {
  title: 'Borrowing and lending',
  text: 'Use an item for up to 72 hours. A card hold is placed, but it is not a charge.',
};
const giveWords = {
  title: 'Giving an item away',
  text: 'Students may ask for your item. You decide who receives it, and there is no fee.',
};
const listWords = ({ prices }: TourOptions) =>
  prices
    ? {
        title: 'Selling an item',
        text: 'Take photos and let AI prepare a first draft. You review every detail and set the price.',
      }
    : {
        title: 'Adding an item',
        text: 'Take photos and let AI prepare a first draft. You review every detail.',
      };
const swapWords = ({ prices }: TourOptions) => ({
  title: 'Swapping items',
  text: prices
    ? 'Offer one of your items for another. Either student may add cash to make the swap fair.'
    : 'Offer one of your items for another. You both decide if the swap is fair.',
});

function waysPage({ prices, borrowing }: TourOptions): PageParts {
  const ways: { icon: IconName; title: string; text: string; show: boolean }[] = [
    {
      icon: 'tag',
      title: 'Buy',
      text: 'Purchase an item from another student.',
      show: prices !== null,
    },
    {
      icon: 'wallet',
      title: 'Sell',
      text: 'Set your price and receive all of it.',
      show: prices !== null,
    },
    {
      icon: 'swap',
      title: 'Swap',
      text: prices
        ? 'Exchange one item for another, with or without cash.'
        : 'Exchange one item for another.',
      show: true,
    },
    {
      icon: 'borrow',
      title: 'Borrow or lend',
      text: 'Use an item for up to 72 hours. A card hold is not a charge.',
      show: borrowing,
    },
    { icon: 'gift', title: 'Give away', text: 'Offer an item free of charge.', show: true },
  ];
  const shown = ways.filter(({ show }) => show);
  const count = { 2: 'Two', 4: 'Four', 5: 'Five' }[shown.length] ?? 'The';
  return {
    title: `${count} ways to exchange clothing`,
    text: 'You may choose a different way for each item, and change it later.',
    button: prices ? 'Show me how to sell' : 'Show me how to add an item',
    body: (
      <>
        <View style={styles.ways}>
          {shown.map(({ icon, title, text }) => (
            <InfoRow key={title} icon={icon} title={title} text={text} />
          ))}
        </View>
        <AppText kind="bodySm" color="textSecondary">
          Everyone completes this short tour, so that each exchange is clear and fair. It takes
          about one minute.
        </AppText>
      </>
    ),
  };
}

function SwapPair() {
  return (
    <View style={styles.pair}>
      <View accessible style={styles.half}>
        <Photo source={navyBlazer} shape={155 / 180} />
        <AppText kind="caption" color="textSecondary">
          You give
        </AppText>
        <AppText kind="bodySmStrong">Navy blazer</AppText>
      </View>
      <Icon name="swap" size={28} />
      <View accessible style={styles.half}>
        <Photo source={denimJacket} shape={155 / 180} />
        <AppText kind="caption" color="textSecondary">
          You receive
        </AppText>
        <AppText kind="bodySmStrong">Denim jacket</AppText>
      </View>
    </View>
  );
}

type QuestionProps = {
  progress: ReactNode;
  options: TourOptions;
  onDone: () => void;
  onBack: () => void;
};

function Question({ progress, options: { prices }, onDone, onBack }: QuestionProps) {
  const [answer, setAnswer] = useState<'scan' | 'help'>();
  const button = {
    none: <Button disabled label="Please choose an answer" onPress={onDone} />,
    scan: <Button label="Try again" onPress={() => setAnswer(undefined)} />,
    help: <Button label="Finish the tour" onPress={onDone} />,
  }[answer ?? 'none'];

  return (
    <Screen title="How BARTR works" onBack={onBack} footer={button}>
      {progress}
      <Heading
        title="A short practice question"
        text="You meet Jordan. The jacket has a hole that was not shown in the photos. What would you do?"
      />
      <View accessibilityRole="radiogroup" style={styles.answers}>
        <OptionCard
          single
          icon="qr"
          title="Scan the code and discuss it later"
          text={
            prices
              ? 'The payment would be released immediately'
              : 'The exchange would be complete immediately'
          }
          selected={answer === 'scan'}
          onPress={() => setAnswer('scan')}
        />
        <OptionCard
          single
          icon="shield"
          title="Do not scan, and select “Get help”"
          text={prices ? 'The payment stays on hold' : 'The exchange stays open'}
          selected={answer === 'help'}
          onPress={() => setAnswer('help')}
        />
      </View>
      {answer === 'scan' && (
        <Banner
          tone="warning"
          title="Thank you for trying. There is a safer choice"
          text={`A scan confirms that everything is in order${prices ? ' and releases the payment' : ''}. If something is wrong, please do not scan. Select “Get help” instead.`}
        />
      )}
      {answer === 'help' && (
        <Learned>
          {prices
            ? 'That is correct. Without a scan, your payment stays protected. Our team will support both of you.'
            : 'That is correct. Without a scan, nothing is final. Our team will support both of you.'}
        </Learned>
      )}
    </Screen>
  );
}

type TourEndProps = Pick<TourPageProps, 'options' | 'onFinish' | 'onBack' | 'isMember'>;

function TourEnd({ options: { prices }, onFinish, onBack, isMember }: TourEndProps) {
  const theme = useTheme();
  return (
    <Screen
      title="How BARTR works"
      onBack={onBack}
      footer={
        isMember ? (
          <Button label="Go to Home" onPress={() => onFinish('guest')} />
        ) : (
          <>
            <Button label="Create my account" onPress={() => onFinish('join')} />
            <Button
              look="secondary"
              label="Look around as a guest"
              onPress={() => onFinish('guest')}
            />
            <Button
              look="quiet"
              label="I already have an account"
              onPress={() => onFinish('login')}
            />
          </>
        )
      }
    >
      <Heading
        done="check"
        title="You are ready to begin"
        text="Thank you for completing the tour. You can review it at any time in your profile."
      />
      <View style={[styles.summary, { borderColor: theme.borderSubtle }]}>
        {prices && <InfoRow icon="tag" title="The price shown is the total price" />}
        <InfoRow icon="camera" title="You approve every detail before publishing" />
        <InfoRow icon="pin" title="Exchanges take place in public campus locations" />
        <InfoRow
          icon="shield"
          title={
            prices
              ? 'Payments are released only after both confirm'
              : 'An exchange is complete only after both confirm'
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[8] },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  ways: { gap: space[24] },
  pair: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  half: { flex: 1, gap: space[8] },
  answers: { gap: space[12] },
  summary: { gap: space[16], paddingVertical: space[8] },
});
