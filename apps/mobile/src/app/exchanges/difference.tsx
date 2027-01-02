import { useLocalSearchParams } from 'expo-router';

import { DifferenceScreen } from '@/features/exchanges/cancel-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <DifferenceScreen id={id} />;
}
