import { useLocalSearchParams } from 'expo-router';

import { PaymentScreen } from '@/features/money/payment-screen';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  return <PaymentScreen id={id} />;
}
