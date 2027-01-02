import type { Notice } from './backend';

type Words = { title: string; text: string; place: string };

/** What a notice says, and the page that it opens. */
export function noticeWords({ kind, about, title }: Notice): Words {
  const item = title ?? 'An item';
  switch (kind) {
    case 'search_match':
      return {
        title: 'A new item fits your search',
        text: item,
        place: `/items/${about.item_id ?? ''}`,
      };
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
