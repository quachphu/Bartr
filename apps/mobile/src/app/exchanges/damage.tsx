import { useLocalSearchParams } from 'expo-router';

import { DamageScreen } from '@/features/exchanges/loan-damage';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <DamageScreen id={id} />;
}
