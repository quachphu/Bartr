import { useLocalSearchParams } from 'expo-router';

import { ReviewSwapScreen } from '@/features/offers/swap-screens';

export default function Route() {
  const { item = '', give = '' } = useLocalSearchParams<{ item?: string; give?: string }>();
  return <ReviewSwapScreen item={item} give={give.split(',')} />;
}
