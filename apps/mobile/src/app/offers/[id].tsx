import { useLocalSearchParams } from 'expo-router';

import { OfferScreen } from '@/features/offers/offer-screen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OfferScreen id={id} />;
}
