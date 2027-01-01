import { router } from 'expo-router';

import { tourOptions } from '@/features/tour/tour-pages';
import { Welcome } from '@/features/tour/welcome';
import { useStart } from '@/lib/queries';

export default function WelcomeRoute() {
  return (
    <Welcome
      options={tourOptions(useStart().data)}
      onBegin={() => router.push('/tour/ways')}
      onLogIn={() => router.push('/login')}
    />
  );
}
