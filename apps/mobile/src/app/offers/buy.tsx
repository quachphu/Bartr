import { useLocalSearchParams } from 'expo-router';

import { BuyScreen } from '@/features/offers/buy-screen';

export default function Route() {
  const { item = '' } = useLocalSearchParams<{ item?: string }>();
  return <BuyScreen item={item} />;
}
