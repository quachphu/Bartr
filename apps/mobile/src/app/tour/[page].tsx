import { router, useLocalSearchParams } from 'expo-router';

import { TourPage } from '@/features/tour/tour-page';
import { tourOptions } from '@/features/tour/tour-pages';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useMe, useStart } from '@/lib/queries';
import { rememberTour } from '@/lib/tour-memory';

export default function TourRoute() {
  const { page, detail } = useLocalSearchParams<{ page: string; detail?: string }>();
  const me = useMe().data;
  const isMember = me !== undefined && me !== null && me.state !== 'new';

  return (
    <TourPage
      id={page}
      detail={detail}
      options={tourOptions(useStart().data)}
      isMember={isMember}
      onGo={(next, chosen) =>
        router.push({ pathname: '/tour/[page]', params: { page: next, detail: chosen } })
      }
      onBack={goBack}
      onLeave={() => enter('/welcome')}
      onFinish={(next) => {
        void rememberTour();
        enter('/home');
        if (next === 'join') router.push('/join/age');
        if (next === 'login') router.push('/login');
      }}
    />
  );
}
