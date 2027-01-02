import { useLocalSearchParams } from 'expo-router';

import { ReportScreen } from '@/features/cases/report-screen';

export default function Route() {
  return (
    <ReportScreen {...useLocalSearchParams<{ item?: string; student?: string; chat?: string }>()} />
  );
}
