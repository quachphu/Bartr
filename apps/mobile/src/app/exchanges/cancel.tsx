import { useLocalSearchParams } from 'expo-router';

import { CancelScreen } from '@/features/exchanges/cancel-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <CancelScreen id={id} />;
}
