import { useLocalSearchParams } from 'expo-router';

import { AnswerScreen } from '@/features/help/help-screens';

export default function Route() {
  const { answer } = useLocalSearchParams<{ answer: string }>();
  return <AnswerScreen id={answer} />;
}
