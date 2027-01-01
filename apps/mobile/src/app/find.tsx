import { useLocalSearchParams } from 'expo-router';

import { ResultsScreen } from '@/features/find/results-screen';

export default function FindRoute() {
  const { filters } = useLocalSearchParams<{ filters?: string }>();
  return <ResultsScreen key={filters} address={filters} />;
}
