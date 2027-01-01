import { codeOf } from '@/lib/backend';
import { problemWords } from '@/lib/problem-words';

import { Banner } from './banner';

/** Explains a failed request above the button that can be pressed again. */
export function ProblemBanner({ problem }: { problem: unknown }) {
  if (!problem) return null;
  const code = codeOf(problem);
  return <Banner tone={code === 'offline' ? 'offline' : 'error'} {...problemWords(code)} />;
}
