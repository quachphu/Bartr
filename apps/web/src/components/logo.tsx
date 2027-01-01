import { logo } from '@bartr/design-tokens';

const colors = { textPrimary: 'var(--color-text-primary)', markGold: 'var(--color-mark-gold)' };

export function Logo() {
  return (
    <svg
      role="img"
      aria-label="BARTR"
      width={logo.width}
      height={logo.height}
      viewBox={`0 0 ${logo.width} ${logo.height}`}
    >
      {logo.paths.map(({ d, color }) => (
        <path key={d} d={d} fill={colors[color]} />
      ))}
    </svg>
  );
}
