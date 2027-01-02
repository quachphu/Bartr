import { useLocalSearchParams } from 'expo-router';

import { ContactScreen } from '@/features/cases/contact-screen';

export default function Route() {
  const { about } = useLocalSearchParams<{ about?: string }>();
  return <ContactScreen kind={about === 'data' || about === 'review' ? about : 'help'} />;
}
