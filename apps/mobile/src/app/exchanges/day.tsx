import { useLocalSearchParams } from 'expo-router';

import { DayScreen, type PlanAnswers } from '@/features/planning/plan-screens';

export default function Route() {
  const { id = '', place, day, at } = useLocalSearchParams<PlanAnswers>();
  return <DayScreen answers={{ id, place, day, at }} />;
}
