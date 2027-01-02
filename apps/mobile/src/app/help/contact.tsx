import { useLocalSearchParams } from 'expo-router';

import { ContactScreen } from '@/features/cases/contact-screen';

export default function Route() {
  const { about, exchange } = useLocalSearchParams<{ about?: string; exchange?: string }>();
  const number = /^\d{1,9}$/.test(exchange ?? '') ? exchange : undefined;
  return (
    <ContactScreen
      kind={about === 'data' || about === 'review' ? about : 'help'}
      {...(number && { exchange: number })}
    />
  );
}
