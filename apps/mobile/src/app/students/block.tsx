import { useLocalSearchParams } from 'expo-router';

import { BlockScreen } from '@/features/students/student-screens';

export default function BlockRoute() {
  const { username = '' } = useLocalSearchParams<{ username?: string }>();
  return <BlockScreen username={username} />;
}
