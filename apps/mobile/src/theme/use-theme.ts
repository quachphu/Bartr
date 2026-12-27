import { color } from '@bartr/design-tokens';
import { useColorScheme } from 'react-native';

/** Colors for the phone's current light or dark setting. */
export function useTheme() {
  return color[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
