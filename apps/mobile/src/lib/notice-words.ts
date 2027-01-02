import type { Notice } from './backend';
import { findPlace } from './filters';

type Words = { title: string; text: string; place: string };

/** What a notice says, and the page that it opens. */
export function noticeWords({ kind, about, title, name: from }: Notice): Words {
  const item = title ?? 'An item';
  const name = from ?? 'The other student';
  const offer = `/offers/${about.offer_id ?? ''}`;
  const exchange = `/exchanges/${about.exchange_id ?? ''}`;
  switch (kind) {
    case 'search_match':
      return {
        title: 'A new item fits your search',
        text: item,
        place: `/items/${about.item_id ?? ''}`,
      };
    case 'swap_offer':
      return { title: `${name} would like to swap`, text: `For “${item}”`, place: offer };
    case 'buy_offer':
      return {
        title: `${name} would like to buy your item`,
        text: `${item}. You have 48 hours to answer.`,
        place: offer,
      };
    case 'sale_accepted':
      return {
        title: `${name} accepted`,
        text: `${item}. Please confirm the payment.`,
        place: exchange,
      };
    case 'payment_held':
      return {
        title: `${name} confirmed the payment`,
        text: `${item}. Please plan the meetup.`,
        place: exchange,
      };
    case 'payment_needed':
      return {
        title: 'Please confirm your payment again',
        text: `${item}. You were not charged.`,
        place: exchange,
      };
    case 'gift_request':
      return {
        title: `${name} asked for your item`,
        text: item,
        place: `/my-items/offers?item=${about.item_id ?? ''}`,
      };
    case 'offer_accepted':
      return {
        title: `${name} said yes`,
        text: `${item}. Please plan the meetup.`,
        place: exchange,
      };
    case 'offer_declined':
      return { title: `${name} declined your offer`, text: item, place: offer };
    case 'not_chosen':
      return { title: `${name} chose another student`, text: item, place: offer };
    case 'item_gone':
      return {
        title: 'An item is not available any more',
        text: item,
        place: about.offer_id ? offer : findPlace({}),
      };
    case 'item_changed':
      return { title: `${name} changed a listing`, text: `Please review “${item}”`, place: offer };
    case 'plan_new':
      return {
        title: `${name} suggests a meetup`,
        text: 'Please look at the place and the time',
        place: `/exchanges/meetup?id=${about.exchange_id ?? ''}`,
      };
    case 'plan_agreed':
      return {
        title: `${name} agreed to your plan`,
        text: 'Your meetup is confirmed',
        place: `/exchanges/meetup?id=${about.exchange_id ?? ''}`,
      };
    case 'late':
      return {
        title: `${name} will be late`,
        text: `About ${String(about.minutes ?? 5)} minutes`,
        place: exchange,
      };
    case 'arrived':
      return { title: `${name} has arrived`, text: 'At your meetup place', place: exchange };
    case 'missed':
      return {
        title: `${name} waited for you`,
        text: 'You can suggest another day',
        place: exchange,
      };
    case 'exchange_ended':
      return { title: 'An exchange has ended', text: item, place: exchange };
    case 'problem_new':
      return {
        title: `${name} reported a problem`,
        text: `${item}. Please tell us your view.`,
        place: `/cases/${about.case_id ?? ''}`,
      };
    case 'problem_answered':
      return {
        title: `${name} answered your report`,
        text: 'Our team compares both views',
        place: `/cases/${about.case_id ?? ''}`,
      };
    case 'case_decided':
      return {
        title: 'Our team has answered',
        text: title ?? 'Please open your report',
        place: `/cases/${about.case_id ?? ''}`,
      };
    case 'item_held':
      return {
        title: 'We are reviewing your listing',
        text: `${item}. It is hidden until then.`,
        place: `/my-items/${about.item_id ?? ''}`,
      };
    case 'account_paused':
      return {
        title: 'Your account is paused',
        text: 'Please read why, and what you can do',
        place: '/settings/paused',
      };
    case 'earnings_ready':
      return {
        title: 'You are ready to earn',
        text: 'Stripe can pay you. Nothing is missing.',
        place: '/earnings',
      };
    case 'earnings_action_needed':
      return {
        title: 'Stripe needs something from you',
        text: 'Accepted exchanges continue. Please complete it soon.',
        place: '/earnings',
      };
    case 'earnings_paused':
      return {
        title: 'Your earnings setup is paused',
        text: 'Your earnings stay yours. Please see what you can do.',
        place: '/earnings',
      };
    case 'earnings_not_available':
      return {
        title: 'Earning is not available for you yet',
        text: 'Please see what still works',
        place: '/earnings',
      };
    case 'withdrawal_paid':
      return {
        title: 'Your withdrawal is complete',
        text: 'The money is at your bank',
        place: `/payments/${about.withdrawal_id ?? ''}`,
      };
    case 'withdrawal_returned':
      return {
        title: 'Your bank returned a withdrawal',
        text: 'The amount is back in your earnings',
        place: `/payments/${about.withdrawal_id ?? ''}`,
      };
    case 'bank_changed':
      return {
        title: 'Your bank account was changed',
        text: 'If this was not you, please write to our team at once',
        place: '/earnings',
      };
    case 'refund_started':
      return {
        title: 'Your refund has started',
        text: 'Your bank usually shows it after 5 to 10 days',
        place: `/payments/${about.refund_id ?? ''}`,
      };
    case 'refund_returned':
      return {
        title: 'Your bank sent the refund back',
        text: 'The amount stays yours. Please contact our team',
        place: `/payments/${about.refund_id ?? ''}`,
      };
    case 'part_taken':
      return {
        title: 'A payment goes back to the buyer',
        text: 'Please see what it means for your earnings',
        place: `/payments/${about.part_id ?? ''}`,
      };
    case 'dispute_new':
      return {
        title: 'A bank is checking one payment',
        text: 'Your other earnings are not affected',
        place: `/payments/${about.payment_id ?? ''}`,
      };
    case 'dispute_won':
      return {
        title: 'The bank has decided for you',
        text: 'The payment is yours',
        place: `/payments/${about.payment_id ?? ''}`,
      };
    case 'money_waiting':
      return {
        title: 'Your earnings are waiting for you',
        text: 'You can withdraw them to your bank',
        place: '/payments/reminder',
      };
    case 'loan_request':
      return {
        title: `${name} would like to borrow your item`,
        text: `${item}. You have 48 hours to answer.`,
        place: offer,
      };
    case 'loan_days':
      return { title: `${name} suggests other days`, text: item, place: offer };
    case 'loan_started':
      return { title: 'The loan has started', text: item, place: exchange };
    case 'return_soon':
      return {
        title: 'Please return the item soon',
        text: `${item}. The return time cannot be extended.`,
        place: exchange,
      };
    case 'loan_overdue':
      return {
        title: 'A borrowed item is overdue',
        text: `${item}. Please meet as soon as possible.`,
        place: exchange,
      };
    case 'item_returned':
      return { title: 'The item has been returned', text: item, place: exchange };
    case 'loan_inspect':
      return {
        title: `${name} chose “Inspect later”`,
        text: `${item}. Your card hold stays active until then.`,
        place: exchange,
      };
    case 'loan_done':
      return {
        title: 'Your loan is complete',
        text: `${item}. The card hold ends now.`,
        place: exchange,
      };
    case 'damage_reported':
      return {
        title: `${name} reported damage`,
        text: `${item}. Please answer within 24 hours.`,
        place: exchange,
      };
    case 'loan_broken':
      return {
        title: `${name} told you about damage`,
        text: `${item}. You can look at it at the return.`,
        place: '/cases',
      };
    case 'loan_lost':
      return {
        title: `${name} cannot return the item`,
        text: `${item}. Please tell us your view.`,
        place: exchange,
      };
    case 'loan_missing':
      return {
        title: 'We opened a missing item case',
        text: `${item}. Please tell us what happened.`,
        place: exchange,
      };
    case 'loan_decided':
      return { title: 'There is a decision about your loan', text: item, place: exchange };
    case 'review_asked':
      return {
        title: `${name} asked for one more review`,
        text: `${item}. Another person looks at it.`,
        place: exchange,
      };
    case 'new_hold':
      return {
        title: 'Please confirm a new card hold',
        text: `${item}. It is not a charge.`,
        place: `/exchanges/pay?id=${about.exchange_id ?? ''}`,
      };
    case 'hold_ended':
      return {
        title: 'The card hold has ended',
        text: `${item}. The question stays open.`,
        place: exchange,
      };
    case 'charge_planned':
      return {
        title: 'We plan to charge your card',
        text: `${item}. You have 48 hours to object.`,
        place: exchange,
      };
    case 'amount_open':
      // Both students receive it, and the page knows who of them pays.
      return {
        title: 'One amount is still open',
        text: `${item}. The card refused it two times.`,
        place: exchange,
      };
    case 'amount_paid':
      return {
        title: 'The decided amount was paid',
        text: item,
        place: exchange,
      };
    case 'exchange_done':
      return { title: 'Your exchange is complete', text: 'Both of you confirmed', place: exchange };
  }
}

const minute = 60_000;
/** "9 min", "3 h" or "April 8". */
export function agoWords(moment: string, now = Date.now()): string {
  const passed = now - new Date(moment).getTime();
  if (passed < minute) return 'Now';
  if (passed < 60 * minute) return `${String(Math.floor(passed / minute))} min`;
  if (passed < 24 * 60 * minute) return `${String(Math.floor(passed / (60 * minute)))} h`;
  return new Date(moment).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
