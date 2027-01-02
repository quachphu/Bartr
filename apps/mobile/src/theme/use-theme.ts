import { color } from '@bartr/design-tokens';

import { useIsDark } from '@/lib/look';

/** Colors for light or dark. */
export function useTheme() {
  return color[useIsDark() ? 'dark' : 'light'];
}
