import type { ColorName } from '@bartr/design-tokens';
import { Text, type TextProps } from 'react-native';

import { textStyles, type TextKind } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

export type AppTextProps = TextProps & {
  kind?: TextKind;
  color?: ColorName;
  heading?: boolean;
};

/** Every word in the app. It uses a Figma text style and grows with the phone's text size. */
export function AppText({
  kind = 'body',
  color = 'textPrimary',
  heading,
  style,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      {...(heading && { accessibilityRole: 'header' as const })}
      {...rest}
      style={[textStyles[kind], { color: theme[color] }, style]}
    />
  );
}
