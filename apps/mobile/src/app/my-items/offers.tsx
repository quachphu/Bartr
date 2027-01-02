import { useLocalSearchParams } from 'expo-router';

import { ChooseStudentScreen } from '@/features/offers/gift-screens';

export default function Route() {
  const { item = '' } = useLocalSearchParams<{ item?: string }>();
  return <ChooseStudentScreen item={item} />;
}
