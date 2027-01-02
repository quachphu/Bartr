import type { MoneyLine, SaleLine } from './backend';
import { momentWords, whenWords } from './exchange-words';
import { showMoney } from './money';

/** "+$25.00" or "−$28.50". */
export const amountWords = (cents: number) =>
  `${cents < 0 ? '−' : '+'}${showMoney(Math.abs(cents))}`;

const words: Record<MoneyLine['state'], string> = {
  soon: 'Not ready yet',
  review: 'Under review',
  paused: 'Waiting',
  ready: 'Received',
  held: 'Card hold',
  paid: 'Paid',
  sending: 'On its way',
  returned: 'Returned',
  dispute: 'Bank review',
  done: 'Started',
  settled: 'Complete',
  open: 'Still open',
};
export function stateWords({ kind, state }: MoneyLine) {
  if (kind === 'withdrawal' && state === 'paid') return 'Sent';
  // Stripe sent the refund. Only the bank knows when it arrives.
  if (kind === 'refund' && state === 'sending') return 'Started';
  if (kind === 'back' && state === 'done') return 'Taken back';
  return words[state];
}

export function titleOf(line: MoneyLine) {
  if (line.kind === 'withdrawal') return 'Withdrawal to your bank';
  if (line.kind === 'refund') return `Refund: ${line.title}`;
  if (line.kind === 'back') return `Back to the buyer: ${line.title}`;
  if (!line.part) return line.title;
  if (line.part === 'price') return `Loan: ${line.title}`;
  return `${line.state === 'held' ? 'Card hold' : 'Damage or loss'}: ${line.title}`;
}

/** "Linen blazer, sold to Daniel". */
export const forWords = ({ title, part, name }: SaleLine) =>
  `${title}, ${part ? 'lent' : 'sold'} to ${name ?? 'a student'}`;

export const shortDate = (moment: string) =>
  new Date(moment).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = (moment: string) =>
  new Date(moment).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

type Step = { title: string; text: string; state: 'done' | 'now' | 'next' };

/** The way of one sale from the buyer to the earnings of the seller. */
export function saleSteps(line: SaleLine, now = Date.now()): Step[] {
  const { state, began_at, confirmed_at, report_until, ready_at } = line;
  if (state === 'returned') {
    return [
      {
        title: `${line.name ?? 'The buyer'} confirmed the payment`,
        text: longDate(began_at),
        state: 'done',
      },
      {
        title: 'The amount went back to the buyer',
        text: 'Nothing was taken from your other earnings',
        state: 'done',
      },
    ];
  }
  const isLoan = line.part !== null && line.part !== undefined;
  const canReport = !isLoan && report_until !== null && new Date(report_until).getTime() > now;
  const isAhead = ready_at !== null && new Date(ready_at).getTime() > now;
  const before: Step[] =
    line.part === 'hold' || line.part === 'later'
      ? [
          {
            title: 'An amount for damage or loss was charged',
            text: `From the card of ${line.name ?? 'the borrower'}`,
            state: 'done',
          },
        ]
      : [
          {
            title: `${line.name ?? (isLoan ? 'The borrower' : 'The buyer')} confirmed the payment`,
            text: longDate(began_at),
            state: 'done',
          },
          {
            title: isLoan ? 'You both confirmed the pickup' : 'Both students confirmed',
            text: momentWords(confirmed_at ?? began_at),
            state: 'done',
          },
        ];
  return [
    ...before,
    ...(state !== 'ready' && canReport
      ? [
          {
            title: 'Time to report a problem',
            text: `Until ${whenWords(report_until).replace(/^on /, '')}`,
            state: 'now' as const,
          },
        ]
      : []),
    state === 'ready'
      ? {
          title: 'Added to your earnings',
          text: momentWords(ready_at ?? began_at),
          state: 'done',
        }
      : {
          title: 'Ready to withdraw',
          text:
            state === 'paused'
              ? 'After Stripe can pay you again'
              : isAhead
                ? `About ${longDate(ready_at)}, when the card money arrives`
                : 'When the card money arrives',
          state: canReport ? 'next' : 'now',
        },
  ];
}
