import { useLocalSearchParams } from 'expo-router';

import { PayScreen } from '@/features/exchanges/pay-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <PayScreen id={id} />;
}
