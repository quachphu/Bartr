import { useLocalSearchParams } from 'expo-router';

import { MyListingScreen } from '@/features/items/my-listing-screen';

export default function MyListingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MyListingScreen id={id} />;
}
