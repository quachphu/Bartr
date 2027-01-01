import { useLocalSearchParams } from 'expo-router';

import { ItemScreen } from '@/features/items/item-screen';

export default function ItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ItemScreen id={id} />;
}
