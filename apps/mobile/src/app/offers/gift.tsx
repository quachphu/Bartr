import { useLocalSearchParams } from 'expo-router';

import { RequestGiftScreen } from '@/features/offers/gift-screens';

export default function Route() {
  const { item = '' } = useLocalSearchParams<{ item?: string }>();
  return <RequestGiftScreen item={item} />;
}
