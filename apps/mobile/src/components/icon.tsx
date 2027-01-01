import { icons, iconStrokeWidth, type ColorName, type IconName } from '@bartr/design-tokens';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme/use-theme';

type IconProps = { name: IconName; size?: number; color?: ColorName };

/** A drawing beside words. Screen readers skip it, because the words already say it. */
export function Icon({ name, size = 24, color = 'textPrimary' }: IconProps) {
  const theme = useTheme();
  const icon: { d: string; filled?: true } = icons[name];
  const paint = theme[color];
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d={icon.d}
          fill={icon.filled ? paint : 'none'}
          stroke={icon.filled ? 'none' : paint}
          strokeWidth={iconStrokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
