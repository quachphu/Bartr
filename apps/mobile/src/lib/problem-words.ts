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
};
const unknown: Words = {
  title: 'Something went wrong',
  text: 'Nothing was changed. Please try again.',
};

/** Plain words for a problem: what happened and what to do. */
export const problemWords = (code: string): Words => words[code] ?? unknown;
