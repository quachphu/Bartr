import { useLocalSearchParams } from 'expo-router';

import { MeetupScreen } from '@/features/planning/meetup-screens';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <MeetupScreen id={id} />;
}
