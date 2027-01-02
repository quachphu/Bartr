import { useLocalSearchParams } from 'expo-router';

import { ScanScreen } from '@/features/exchanges/code-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ScanScreen id={id} />;
}
