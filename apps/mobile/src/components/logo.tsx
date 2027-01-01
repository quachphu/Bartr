import { logo } from '@bartr/design-tokens';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme/use-theme';

export function Logo() {
  const theme = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="BARTR">
      <Svg
        width={logo.width}
        height={logo.height}
        viewBox={`0 0 ${String(logo.width)} ${String(logo.height)}`}
      >
        {logo.paths.map(({ d, color }) => (
          <Path key={d} d={d} fill={theme[color]} />
        ))}
      </Svg>
    </View>
  );
}
