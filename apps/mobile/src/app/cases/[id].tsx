import { useLocalSearchParams } from 'expo-router';

import { CaseScreen } from '@/features/cases/case-screen';

export default function Route() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  return <CaseScreen id={id} start={start} />;
}
