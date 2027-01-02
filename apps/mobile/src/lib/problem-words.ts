type Words = { title: string; text: string };

const words: Record<string, Words> = {
  offline: {
    title: 'You are offline',
    text: 'Please check your connection and try again.',
  },
  signed_out: {
    title: 'Please log in again',
    text: 'For your safety, we ended this session. Nothing is lost.',
  },
  too_many_codes: {
    title: 'Please wait a moment',
    text: 'Too many codes were requested. Please try again in a few minutes.',
  },
  policies_missing: {
    title: 'New accounts are not open yet',
    text: 'You are welcome to look around as a guest and to join us soon.',
  },
  policies_changed: {
    title: 'Our documents changed',
    text: 'Please read the new version and agree again.',
  },
  not_found: {
    title: 'This item is not available',
    text: 'It may have a new owner, or the student removed it.',
  },
  photo_invalid: {
    title: 'We could not use one of the photos',
    text: 'Please take a new photo or choose another one.',
  },
  too_many_photos: {
    title: 'This is enough for today',
    text: 'You added many photos in one day. Your draft is saved. Please continue tomorrow.',
  },
  item_invalid: {
    title: 'One of the details does not fit',
    text: 'Please look at the details again. Nothing was published.',
  },
  photo_too_large: {
    title: 'One photo is too large',
    text: 'Please take a new photo or choose another one.',
  },
  ai_failed: {
    title: 'AI could not prepare a draft',
    text: 'Your photos are saved. You may try again or fill in the details yourself.',
  },
  ai_busy: {
    title: 'AI is busy at the moment',
    text: 'Your photos are saved. You may try again or fill in the details yourself.',
  },
  ai_limit: {
    title: 'AI has reached its limit for today',
    text: 'Your photos are saved. You may fill in the details yourself.',
  },
  ai_off: {
    title: 'AI is not available at the moment',
    text: 'Your photos are saved. You may fill in the details yourself.',
  },
  ai_not_allowed: {
    title: 'AI is switched off for your listings',
    text: 'You can change this in your profile. You may fill in the details yourself.',
  },
  already_asked: {
    title: 'You already asked for this item',
    text: 'Your offer is in Exchanges.',
  },
  too_many_offers: {
    title: 'This is enough for today',
    text: 'You sent many offers in one day. Please continue tomorrow.',
  },
  give_invalid: {
    title: 'One of your items is not available',
    text: 'It may be reserved or paused. Please go back and choose again.',
  },
  days_invalid: {
    title: 'Please choose at least one day',
    text: 'The owner needs to know when you can meet.',
  },
  message_too_long: { title: 'Your message is too long', text: 'Please use fewer words.' },
  own_item: { title: 'This is your own item', text: 'Please choose an item of another student.' },
  not_for_swap: {
    title: 'This item is not for a swap any more',
    text: 'The owner changed the listing. Please open the item again.',
  },
  not_for_free: {
    title: 'This item is not open for requests',
    text: 'The owner changed the listing, or the time for requests is over.',
  },
  offer_ended: {
    title: 'This offer has ended',
    text: 'It was taken back, or the time for an answer is over.',
  },
  item_taken: {
    title: 'One of the items is not available any more',
    text: 'It is part of another exchange. Nothing was changed for you.',
  },
  item_reserved: {
    title: 'This item is reserved',
    text: 'You accepted an offer, so the listing is locked. You can cancel the exchange first.',
  },
  exchange_ended: {
    title: 'This exchange has ended',
    text: 'Nothing can be changed any more.',
  },
  plan_invalid: {
    title: 'This plan is not possible',
    text: 'Please choose an open place and a later time, before the last day.',
  },
  plan_old: {
    title: 'This plan is no longer open',
    text: 'The time is over, or there is a newer plan. Please look again.',
  },
  too_many_changes: {
    title: 'This plan is final',
    text: 'It was changed twice already. Please meet as agreed, or cancel the exchange.',
  },
  no_plan: { title: 'There is no meetup yet', text: 'Please agree on a place and a time first.' },
  too_early: {
    title: 'Please wait a little longer',
    text: 'The other student may still be on the way.',
  },
  has_arrived: {
    title: 'The other student has arrived',
    text: 'Please look for each other at the meetup place.',
  },
  nothing_to_check: { title: 'There is nothing to check', text: 'Please continue with the code.' },
  photos_missing: {
    title: 'One photo is missing',
    text: 'Each of you takes a photo of the item that you receive.',
  },
  photos_first: {
    title: 'Please confirm the photos first',
    text: 'The code opens after both of you confirmed the photos.',
  },
  photos_final: {
    title: 'The photos are final',
    text: 'One of you confirmed them already, so they cannot be changed.',
  },
  check_first: {
    title: 'Please check the item first',
    text: 'The code opens after you have checked what you receive.',
  },
  reason_invalid: { title: 'Please choose a reason', text: 'Nothing was changed.' },
  wrong_code: {
    title: 'This code is not correct',
    text: 'Please use the 6 numbers from the most recent email. A code is valid for 10 minutes.',
  },
  username_taken: {
    title: 'Please choose another username',
    text: 'This username is not available. Please choose another one.',
  },
  username_invalid: {
    title: 'Please choose another username',
    text: 'Please use 3 to 20 small letters, numbers, points or underscores.',
  },
  username_too_soon: {
    title: 'Please wait a little longer',
    text: 'You may change your username once every 30 days.',
  },
  exchanges_open: {
    title: 'Please complete your exchanges first',
    text: 'Another student is counting on you. Your account was not changed.',
  },
  account_invalid: {
    title: 'One of the answers does not fit',
    text: 'Please look at it again. Nothing was changed.',
  },
  item_held: {
    title: 'We are reviewing this listing',
    text: 'You cannot change it until our team has looked at it.',
  },
  stripe_away: {
    title: 'Stripe does not answer at the moment',
    text: 'Nothing was changed. Please try again in a moment.',
  },
  earnings_closed: {
    title: 'Selling is not open yet',
    text: 'You can still swap and give items away.',
  },
  earnings_first: {
    title: 'Please set up your earnings first',
    text: 'Stripe needs a few details before you can sell. Nothing that you wrote is lost.',
  },
  earnings_old: {
    title: 'We could not ask Stripe',
    text: 'We ask Stripe each time before you sell or withdraw. Please try again in a moment.',
  },
  payments_closed: {
    title: 'Payments are not open at the moment',
    text: 'Nothing was changed or charged. You can still swap and give items away.',
  },
  withdrawals_paused: {
    title: 'You cannot withdraw at the moment',
    text: 'Stripe needs something from you first. Your earnings are safe. Please open your earnings setup.',
  },
  withdrawals_closed: {
    title: 'Withdrawals are not open yet',
    text: 'Your earnings are safe. Please try again later.',
  },
  withdrawal_open: {
    title: 'One withdrawal is on its way',
    text: 'You can ask for the next one when it has reached your bank.',
  },
  debt_open: {
    title: 'Withdrawals wait for a refund',
    text: 'A part of an older sale went back to the buyer. Your next earnings pay it first.',
  },
  cost_changed: {
    title: 'The withdrawal cost has changed',
    text: 'You see the new cost now. Nothing was sent.',
  },
  amount_too_small: {
    title: 'This amount is too small',
    text: 'Please choose an amount that is higher than the withdrawal cost.',
  },
  not_enough_ready: {
    title: 'This is more than what is ready',
    text: 'Please choose a smaller amount. Nothing was sent.',
  },
  bank_new: {
    title: 'Your bank account is new',
    text: 'For your safety, we wait some days after a change. Nobody else can then take your earnings.',
  },
  bank_refused: {
    title: 'Your bank returned the last withdrawal',
    text: 'Please add your bank account again at Stripe. Your earnings are safe.',
  },
  payments_paused: {
    title: 'New payments are paused for a moment',
    text: 'Nothing was changed or charged. What you agreed before continues.',
  },
  price_too_low: {
    title: 'This price is too low',
    text: 'Please choose a higher price, or give the item away.',
  },
  price_too_high: {
    title: 'This price is above the limit',
    text: 'The limit is lower for your first exchanges. It protects both students.',
  },
  price_changed: {
    title: 'The price has changed',
    text: 'You see the new price now. Nothing was sent or charged.',
  },
  not_for_sale: {
    title: 'This item is not for sale any more',
    text: 'The owner changed the listing. Please open the item again.',
  },
  month_limit: {
    title: 'You reached the limit for this month',
    text: 'New sellers have a limit for 30 days. You can accept this offer later, or contact us.',
  },
  seller_not_ready: {
    title: 'The seller cannot receive payments at the moment',
    text: 'Nothing was charged. Please write to the seller, or try again later.',
  },
  payment_first: {
    title: 'The payment comes first',
    text: 'The buyer confirms the payment before you plan the meetup.',
  },
  payment_running: {
    title: 'The payment is being completed',
    text: 'Please wait a moment. The exchange can no longer be cancelled.',
  },
  app_too_old: {
    title: 'Please update BARTR',
    text: 'This step needs the newest version of the app. Nothing was changed.',
  },
  money_inside: {
    title: 'You still have money in BARTR',
    text: 'Please withdraw it or contact our team first. Your account was not changed.',
  },
  account_paused: {
    title: 'Your account is paused',
    text: 'You can finish what is open, but not start something new. Your profile tells you why.',
  },
  case_invalid: {
    title: 'Something is missing',
    text: 'Please look at your answers again. Nothing was sent.',
  },
  case_closed: {
    title: 'Our team has answered already',
    text: 'If you still need help, please write to us again.',
  },
  too_many_cases: {
    title: 'We received many messages today',
    text: 'Please write to contact@bartrinc.com, or try again tomorrow.',
  },
  message_empty: { title: 'Your message is empty', text: 'Please write a few words.' },
  about_contact: {
    title: 'Please leave out contact details',
    text: 'A phone number, an address or a link is not allowed here. You can arrange everything in the chat.',
  },
  words_refused: {
    title: 'Please choose other words',
    text: 'One word is not allowed on BARTR. Your text is still here, so you can change it.',
  },
  chat_closed: {
    title: 'This chat is closed',
    text: 'You cannot write to this student at the moment.',
  },
  too_many_messages: {
    title: 'This is enough for today',
    text: 'You sent many messages in one day. Please continue tomorrow.',
  },
  too_many_chats: {
    title: 'This is enough for today',
    text: 'You started many chats in one day. Please continue tomorrow.',
  },
  review_closed: {
    title: 'The time for a review is over',
    text: 'A review is possible for 7 days after an exchange.',
  },
  review_invalid: { title: 'Please choose the stars first', text: 'Nothing was sent.' },
  borrowing_closed: {
    title: 'Borrowing is not available at the moment',
    text: 'Selling, swapping and giving away continue. A loan that began ends as usual.',
  },
  not_to_borrow: {
    title: 'This item is not for borrowing',
    text: 'Please open the item again. The owner may have changed it.',
  },
  value_too_high: {
    title: 'The value is too high for a loan',
    text: 'An item to borrow can be worth $100.00 at most.',
  },
  loan_days_invalid: {
    title: 'Please choose other days',
    text: 'The days start tomorrow at the earliest and are not longer than the lender allows.',
  },
  days_taken: {
    title: 'These days are not free any more',
    text: 'Please choose other days in the calendar. Nothing was sent.',
  },
  return_first: {
    title: 'Please return the other item first',
    text: 'One borrowed item is overdue. After the return, you can borrow again.',
  },
  one_loan: {
    title: 'One item at a time',
    text: 'You can borrow the next item after you returned the first one.',
  },
  amount_open: {
    title: 'One amount is still open',
    text: 'Please pay it in your exchanges. After that, you can borrow and buy again.',
  },
  borrower_busy: {
    title: 'This student cannot borrow at the moment',
    text: 'The student has another loan. Nothing was accepted.',
  },
  loan_running: {
    title: 'The item is with the borrower',
    text: 'A loan that began ends with the return. Please plan the meetup for it.',
  },
  agree_first: {
    title: 'Please read and agree first',
    text: 'You need to agree to the card hold before the item can change hands.',
  },
  too_late: {
    title: 'The time for this is over',
    text: 'Nothing was changed. Our team can help you if you have a question.',
  },
  not_returned: {
    title: 'The item is not back yet',
    text: 'This is possible after both of you scanned the return.',
  },
  loan_complete: {
    title: 'This loan is complete',
    text: 'The card hold has ended, so a report is not possible any more.',
  },
  amount_invalid: {
    title: 'This amount is not possible',
    text: 'Please enter more than zero and not more than the value of the item.',
  },
  report_invalid: {
    title: 'This report is not possible now',
    text: 'Please open the exchange again. Nothing was sent.',
  },
  already_reported: {
    title: 'A report is open already',
    text: 'You can read it and answer in the exchange.',
  },
  too_many_searches: {
    title: 'You have 20 saved searches',
    text: 'Please remove one of them before you save a new one.',
  },
};
const unknown: Words = {
  title: 'Something went wrong',
  text: 'Nothing was changed. Please try again.',
};

/** Plain words for a problem: what happened and what to do. */
export const problemWords = (code: string): Words => words[code] ?? unknown;
