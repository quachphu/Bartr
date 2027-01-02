import type Stripe from 'stripe';

import {
  balanceOf,
  disputeFactsOf,
  factsOf,
  isRefusal,
  keepOurRules,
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
  takeBack,
  takeCost,
  takePayment,
  type Transfer,
  type TransferBack,
  type Withdrawal,
} from '../_shared/stripe.ts';
import type { Job } from './handler.ts';

type Ask = <Answer>(name: string, values: Record<string, unknown>) => Promise<Answer>;

/** Each task can run again at any time: it does the work once, or sees that it is done. */
export function tasks(stripe: Stripe, ask: Ask) {
  /** Changes or reads the payment at Stripe, then saves what is true. `over`: with these states the job is done. */
  const settle =
    (act: (stripe: Stripe, intent: string) => Promise<Stripe.PaymentIntent>, over?: string[]) =>
    async ({ intent = '' }: Job['payload']) => {
      const seenAt = new Date();
      const facts = paymentFactsOf(await act(stripe, intent));
      const state = await ask<string | null>('update_payment_v1', {
        p_intent: intent,
        p_facts: facts,
        p_seen_at: seenAt,
      });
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
    release_payment: settle(releasePayment, ['released', 'ended']),
  };
}
