import { useLocalSearchParams } from 'expo-router';

import { EarlyScreen } from '@/features/exchanges/loan-running';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <EarlyScreen id={id} />;
}
