import { useLocalSearchParams } from 'expo-router';

import { ShowCodeScreen } from '@/features/exchanges/code-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ShowCodeScreen id={id} />;
}
