import { useLocalSearchParams } from 'expo-router';

import { MyItemsScreen } from '@/features/items/my-items-screen';

export default function MyItemsRoute() {
  const { show } = useLocalSearchParams<{ show?: string }>();
  return <MyItemsScreen show={show === 'drafts' ? 'drafts' : 'items'} />;
}
