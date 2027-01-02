import { useLocalSearchParams } from 'expo-router';

import { BorrowCheckScreen } from '@/features/offers/borrow-screens';

export default function Route() {
  const {
    item = '',
    first = '',
    last = '',
  } = useLocalSearchParams<{ item?: string; first?: string; last?: string }>();
  return <BorrowCheckScreen item={item} first={first} last={last} />;
}
