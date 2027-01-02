import { useLocalSearchParams } from 'expo-router';

import { InspectScreen } from '@/features/exchanges/inspect-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <InspectScreen id={id} />;
}
