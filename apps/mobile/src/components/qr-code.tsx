import { radius, space } from '@bartr/design-tokens';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { encode } from 'uqr';

import { useTheme } from '@/theme/use-theme';

type QrCodeProps = { text: string; label: string };

/** Always dark on light, because many cameras cannot read a light code in dark mode. */
export function QrCode({ text, label }: QrCodeProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { data, size } = encode(text, { border: 0, ecc: 'M' });
  const side = Math.min(width - space[64] * 2, 184);
  const path = data
    .flatMap((row, y) => row.map((isOn, x) => (isOn ? `M${String(x)} ${String(y)}h1v1h-1z` : '')))
    .join('');
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        styles.panel,
        { backgroundColor: theme.textOnPhoto, borderColor: theme.borderSubtle },
      ]}
    >
      <Svg width={side} height={side} viewBox={`0 0 ${String(size)} ${String(size)}`}>
        <Path d={path} fill={theme.bgCamera} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { alignSelf: 'center', padding: space[16], borderRadius: radius.md, borderWidth: 1 },
});
