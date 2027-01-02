import { useLocalSearchParams } from 'expo-router';

import { EnterCodeScreen } from '@/features/exchanges/code-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <EnterCodeScreen id={id} />;
}
