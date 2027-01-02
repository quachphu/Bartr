import { useLocalSearchParams } from 'expo-router';

import type { Way } from '@/lib/backend';
import { PublishedScreen } from '@/features/listing/published-screen';

const ways: readonly Way[] = ['sell', 'swap', 'borrow', 'gift'];

export default function PublishedRoute() {
  const { way, id } = useLocalSearchParams<{ way?: string; id?: string }>();
  return <PublishedScreen way={ways.find((one) => one === way) ?? 'swap'} id={id} />;
}
