import { useLocalSearchParams } from 'expo-router';

import { SentScreen } from '@/features/money/withdraw-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <SentScreen id={id} />;
}
