import { icons, iconStrokeWidth, type IconName } from '@bartr/design-tokens';

/** A picture next to words. The words carry the meaning, so screen readers skip it. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const icon = icons[name];
  const filled = 'filled' in icon;

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d={icon.d}
        fill={filled ? 'currentColor' : 'none'}
        stroke={filled ? 'none' : 'currentColor'}
        strokeWidth={iconStrokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
