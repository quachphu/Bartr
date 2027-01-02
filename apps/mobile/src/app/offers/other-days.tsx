import { useLocalSearchParams } from 'expo-router';

import { OtherDaysScreen } from '@/features/offers/loan-offer';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <OtherDaysScreen id={id} />;
}
