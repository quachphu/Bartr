import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';

import { QueryGate } from '@/components/query-gate';
import { findStartPlace } from '@/lib/start-place';

export default function StartRoute() {
  const client = useQueryClient();
  const place = useQuery({
    queryKey: ['start-place'],
    queryFn: () => findStartPlace(client),
    gcTime: 0,
    staleTime: 0,
  });
  return (
    <QueryGate query={place} back={false}>
      {(href) => <Redirect href={href} />}
    </QueryGate>
  );
}
