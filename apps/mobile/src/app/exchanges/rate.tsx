import { useLocalSearchParams } from 'expo-router';

import { ReviewScreen } from '@/features/exchanges/review-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ReviewScreen id={id} />;
}
