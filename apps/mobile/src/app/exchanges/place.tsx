import { useLocalSearchParams } from 'expo-router';

import { PlaceScreen, type PlanAnswers } from '@/features/planning/plan-screens';

export default function Route() {
  const { id = '', place, day, at } = useLocalSearchParams<PlanAnswers>();
  return <PlaceScreen answers={{ id, place, day, at }} />;
}
