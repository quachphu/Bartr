import type Stripe from 'stripe';

import {
  balanceOf,
  disputeFactsOf,
  factsOf,
  forgetCard,
  forgetPayer,
  isCardNo,
  isRefusal,
  isUnconfirmed,
  keepOurRules,
  type Payment,
  paymentFactsOf,
  payoutFactsOf,
  readPayment,
  readSeller,
  type Refund,
  refundFactsOf,
  releasePayment,
  sendPayout,
  sendRefund,
  sendTransfer,
  startHold,
  takeBack,
  takeCost,
  takePayment,
  type Transfer,
  type TransferBack,
  useCard,
  type Withdrawal,
} from '../_shared/stripe.ts';
import type { Job } from './handler.ts';

type Ask = <Answer>(name: string, values: Record<string, unknown>) => Promise<Answer>;

/** Each task can run again at any time: it does the work once, or sees that it is done. */
export function tasks(stripe: Stripe, ask: Ask) {
  const savePayment = (intent: Stripe.PaymentIntent, seenAt: Date) =>
    ask<string | null>('update_payment_v1', {
      p_intent: intent.id,
      p_facts: paymentFactsOf(intent),
      p_seen_at: seenAt,
    });
  /**
   * Uses the saved card of a borrower without the borrower: for one new hold, or for an amount that was decided and
   * announced 48 hours before. The database says at this moment if it is allowed. There is always one payment at
   * Stripe for it, so two tries, or a student who pays in the app, never pay twice.
   */
  const tryCard = async ({ payment = '' }: Job['payload']) => {
    const one = await ask<(Payment & { refusals: number }) | null>('card_to_try_v1', {
      p_payment: payment,
    });
    if (!one) return;
    const refusal = () =>
      ask('card_refused_v1', { p_payment: one.id, p_refusals: one.refusals }).then(() => undefined);
    if (!one.card) return refusal();
    let { intent } = one;
    if (!intent) {
      intent = (await startHold(stripe, one)).id;
      const saved = await ask<string>('save_payment_intent_v1', {
        p_payment: one.id,
        p_intent: intent,
      });
      if (saved === 'exchange_ended') return;
      intent = saved;
    }
    let seenAt = new Date();
    try {
      const once = `${one.id}:${String(one.refusals)}`;
      const used = await useCard(stripe, intent, one.card, { alone: true, once });
      if (isUnconfirmed(used)) return refusal();
      await savePayment(used, seenAt);
    } catch (problem) {
      if (isCardNo(problem)) return refusal();
      if (!isRefusal(problem)) throw problem;
      if (problem.param === 'payment_method') return refusal();
      // The student confirmed it in the app in this moment. Anything else is a mistake of ours, never of the card.
      seenAt = new Date();
      const now = await readPayment(stripe, intent);
      if (isUnconfirmed(now)) throw problem;
      await savePayment(now, seenAt);
    }
  };
  /** Changes or reads the payment at Stripe, then saves what is true. `over`: with these states the job is done. */
  const settle =
    (
      act: (stripe: Stripe, intent: string, cents?: number) => Promise<Stripe.PaymentIntent>,
      over?: string[],
    ) =>
    async ({ intent = '', cents }: Job['payload']) => {
      const seenAt = new Date();
      const state = await savePayment(await act(stripe, intent, cents), seenAt);
      if (state && over && !over.includes(state)) throw new Error('not_finished');
    };
  /** A clear "no" made nothing, so the next try gets a new key. After silence, the same key finds what was made. */
  const refused = async (what: 'transfer' | 'withdrawal' | 'refund' | 'back', id: string) => {
    await ask('stripe_refused_v1', { p_what: what, p_id: id });
    throw new Error('stripe_refused');
  };
  const saveWithdrawal = (id: string, facts: object, seenAt: Date) =>
    ask('update_withdrawal_v1', { p_withdrawal: id, p_facts: facts, p_seen_at: seenAt });
  const saveRefund = (refund: Stripe.Refund, seenAt: Date) =>
    ask('update_refund_v1', { p_facts: refundFactsOf(refund), p_seen_at: seenAt });
  /** True when the bank gets the money. */
  const payBank = async (one: Withdrawal): Promise<boolean> => {
    const seenAt = new Date();
    try {
      const payout = await sendPayout(stripe, one);
      await saveWithdrawal(one.id, payoutFactsOf(payout), seenAt);
      return true;
    } catch (problem) {
      if (!isRefusal(problem)) throw problem;
      // The card money can arrive some hours later than Stripe said.
      if (problem.code === 'balance_insufficient') return refused('withdrawal', one.id);
      const facts = {
        stripe_id: null,
        status: 'refused',
        arrives_on: null,
        why: problem.code ?? 'unknown',
      };
      await saveWithdrawal(one.id, facts, seenAt);
      return false;
    }
  };
  return {
    send_money: async ({ transfer = '' }: Job['payload']) => {
      const one = await ask<Transfer | null>('transfer_to_send_v1', { p_transfer: transfer });
      if (one?.state !== 'waiting') return;
      await keepOurRules(stripe, one.account);
      const made = await sendTransfer(stripe, one).catch((problem: unknown) => {
        if (isRefusal(problem)) return refused('transfer', one.id);
        throw problem;
      });
      await ask('transfer_sent_v1', { p_transfer: one.id, p_stripe_id: made.id });
    },
    send_withdrawal: async ({ withdrawal = '' }: Job['payload']) => {
      const one = await ask<Withdrawal | null>('withdrawal_to_send_v1', {
        p_withdrawal: withdrawal,
      });
      if (!one || one.state === 'returned') return;
      if (!one.stripe_id && !(await payBank(one))) return;
      for (const cost of one.costs) {
        if (cost.stripe_id) continue;
        const { id } = await takeCost(stripe, one.id, cost);
        await ask('cost_taken_v1', { p_id: cost.id, p_stripe_id: id });
      }
    },
    read_withdrawal: async ({ withdrawal = '' }: Job['payload']) => {
      const { account, stripe_id } = await ask<{ account: string; stripe_id: string }>(
        'withdrawal_at_stripe_v1',
        { p_withdrawal: withdrawal },
      );
      const seenAt = new Date();
      const payout = await stripe.payouts.retrieve(stripe_id, {}, { stripeAccount: account });
      await saveWithdrawal(withdrawal, payoutFactsOf(payout), seenAt);
    },
    send_refund: async ({ refund = '' }: Job['payload']) => {
      const one = await ask<Refund | null>('refund_to_send_v1', { p_refund: refund });
      if (!one || one.stripe_id) return;
      const seenAt = new Date();
      const made = await sendRefund(stripe, one).catch((problem: unknown) => {
        if (isRefusal(problem)) return refused('refund', one.id);
        throw problem;
      });
      await saveRefund(made, seenAt);
    },
    read_refund: async ({ refund = '' }: Job['payload']) => {
      const seenAt = new Date();
      await saveRefund(await stripe.refunds.retrieve(refund), seenAt);
    },
    take_back: async ({ back = '' }: Job['payload']) => {
      const one = await ask<TransferBack | null>('back_to_take_v1', { p_back: back });
      if (!one || one.stripe_id) return;
      const { id } = await takeBack(stripe, one).catch((problem: unknown) => {
        if (isRefusal(problem)) return refused('back', one.id);
        throw problem;
      });
      await ask('back_taken_v1', { p_id: one.id, p_stripe_id: id });
    },
    read_dispute: async ({ dispute = '' }: Job['payload']) => {
      const seenAt = new Date();
      const facts = disputeFactsOf(await stripe.disputes.retrieve(dispute));
      await ask('update_dispute_v1', { p_facts: facts, p_seen_at: seenAt });
    },
    compare: async ({ place = '' }: Job['payload']) => {
      const expected = () => ask<number>('expected_v1', { p_place: place });
      const ours = await expected();
      const where = place === 'platform' ? {} : { stripeAccount: place };
      const theirs = balanceOf(await stripe.balance.retrieve({}, where));
      // Something was paid in this second. Look again later.
      if ((await expected()) !== ours) throw new Error('money_moved');
      await ask('compared_v1', { p_place: place, p_ours_cents: ours, p_stripe_cents: theirs });
    },
    daily: () => ask('daily_v1', {}),
    read_seller: async ({ account = '' }: Job['payload']) => {
      const seenAt = new Date();
      const facts = factsOf(await readSeller(stripe, account));
      await ask('update_payout_account_v1', {
        p_account: account,
        p_facts: facts,
        p_seen_at: seenAt,
      });
    },
    read_payment: settle(readPayment),
    take_payment: settle(takePayment, ['charged', 'ended']),
    take_part: async (payload: Job['payload']) => {
      // Without this, a lost amount would mean "take everything".
      if (!Number.isSafeInteger(payload.cents) || Number(payload.cents) <= 0) {
        throw new Error('amount_missing');
      }
      await settle(takePayment, ['charged', 'ended'])(payload);
    },
    try_hold: tryCard,
    charge_later: tryCard,
    forget_card: ({ card = '' }: Job['payload']) => forgetCard(stripe, card),
    forget_payer: ({ customer = '' }: Job['payload']) => forgetPayer(stripe, customer),
    release_payment: settle(releasePayment, ['released', 'ended']),
  };
}
