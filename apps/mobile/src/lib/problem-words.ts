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
