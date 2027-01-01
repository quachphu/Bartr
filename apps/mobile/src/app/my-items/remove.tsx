import { useLocalSearchParams } from 'expo-router';

import { RemoveListingScreen } from '@/features/items/my-listing-screen';

export default function RemoveListingRoute() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <RemoveListingScreen id={id} />;
}
