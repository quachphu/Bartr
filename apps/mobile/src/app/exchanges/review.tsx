import { useLocalSearchParams } from 'expo-router';

import { ReviewPlanScreen, type PlanAnswers } from '@/features/planning/plan-screens';

export default function Route() {
  const { id = '', place, day, at } = useLocalSearchParams<PlanAnswers>();
  return <ReviewPlanScreen answers={{ id, place, day, at }} />;
}
