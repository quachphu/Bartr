import { useLocalSearchParams } from 'expo-router';

import { BorrowScreen } from '@/features/offers/borrow-screens';

export default function Route() {
  const { item = '' } = useLocalSearchParams<{ item?: string }>();
  return <BorrowScreen item={item} />;
}
