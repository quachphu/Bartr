import { useLocalSearchParams } from 'expo-router';

import { ProblemScreen } from '@/features/cases/problem-screen';

export default function Route() {
  const { id = '', reason } = useLocalSearchParams<{ id?: string; reason?: string }>();
  return <ProblemScreen id={id} reason={reason} />;
}
