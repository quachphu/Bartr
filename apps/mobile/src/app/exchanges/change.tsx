import { useLocalSearchParams } from 'expo-router';

import { ChangePlanScreen } from '@/features/planning/meetup-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <ChangePlanScreen id={id} />;
}
