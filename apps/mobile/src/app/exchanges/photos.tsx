import { useLocalSearchParams } from 'expo-router';

import { ExchangePhotosScreen } from '@/features/exchanges/photos-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ExchangePhotosScreen id={id} />;
}
