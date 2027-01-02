import { useLocalSearchParams } from 'expo-router';

import { ChooseSwapScreen } from '@/features/offers/swap-screens';

export default function Route() {
  const { item = '' } = useLocalSearchParams<{ item?: string }>();
  return <ChooseSwapScreen item={item} />;
}
