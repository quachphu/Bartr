import { useLocalSearchParams } from 'expo-router';

import { ExchangeScreen } from '@/features/exchanges/exchange-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ExchangeScreen id={id} />;
}
