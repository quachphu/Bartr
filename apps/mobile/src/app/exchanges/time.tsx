import { useLocalSearchParams } from 'expo-router';

import { TimeScreen, type PlanAnswers } from '@/features/planning/plan-screens';

export default function Route() {
  const { id = '', place, day, at } = useLocalSearchParams<PlanAnswers>();
  return <TimeScreen answers={{ id, place, day, at }} />;
}
