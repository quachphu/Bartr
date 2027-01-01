import { useLocalSearchParams } from 'expo-router';

import { PolicyScreen } from '@/features/policies/policy-screen';

export default function PolicyRoute() {
  const { document } = useLocalSearchParams<{ document: string }>();
  return <PolicyScreen document={document} />;
}
