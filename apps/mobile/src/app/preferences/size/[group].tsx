import { useLocalSearchParams } from 'expo-router';

import { SizeGroupScreen } from '@/features/preferences/size-screens';

export default function SizeGroupRoute() {
  const { group } = useLocalSearchParams<{ group: string }>();
  return <SizeGroupScreen group={group} />;
}
