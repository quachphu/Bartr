import { useLocalSearchParams } from 'expo-router';

import { RecordScreen } from '@/features/exchanges/record-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <RecordScreen id={id} />;
}
