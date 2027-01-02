import { useLocalSearchParams } from 'expo-router';

import { ReviewScreen } from '@/features/money/withdraw-screens';

export default function Route() {
  const { cents = '' } = useLocalSearchParams<{ cents?: string }>();
  return <ReviewScreen cents={Number(cents)} />;
}
