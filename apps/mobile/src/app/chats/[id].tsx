import { useLocalSearchParams } from 'expo-router';

import { ChatScreen } from '@/features/chat/chat-screen';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatScreen id={id} />;
}
