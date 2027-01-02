import { useLocalSearchParams } from 'expo-router';

import { ItemDaysScreen } from '@/features/items/my-listing-screen';

export default function ItemDaysRoute() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ItemDaysScreen id={id} />;
}
