import { useLocalSearchParams } from 'expo-router';

import { LossScreen } from '@/features/exchanges/loan-damage';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <LossScreen id={id} />;
}
