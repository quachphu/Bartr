import { router } from 'expo-router';

import { LinkRow } from './list-row';

type ProblemRowProps = { exchange: string; title?: string; isUnsafe?: boolean };

/** Opens the form for a problem with an exchange, or the report that exists already. */
export function ProblemRow({ exchange, title = 'Get help', isUnsafe = false }: ProblemRowProps) {
  return (
    <LinkRow
      icon="help"
      title={title}
      onPress={() =>
        router.push(`/exchanges/problem?id=${exchange}${isUnsafe ? '&reason=unsafe' : ''}`)
      }
    />
  );
}
