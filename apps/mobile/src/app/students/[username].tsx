import { useLocalSearchParams } from 'expo-router';

import { StudentScreen } from '@/features/students/student-screens';

export default function StudentRoute() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <StudentScreen username={username} />;
}
