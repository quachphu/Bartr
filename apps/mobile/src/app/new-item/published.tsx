import { useLocalSearchParams } from 'expo-router';

import { PublishedScreen } from '@/features/listing/published-screen';

export default function PublishedRoute() {
  const { way, id } = useLocalSearchParams<{ way?: string; id?: string }>();
  return <PublishedScreen way={way === 'gift' || way === 'sell' ? way : 'swap'} id={id} />;
}
