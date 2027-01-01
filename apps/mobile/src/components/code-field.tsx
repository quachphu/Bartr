import { radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

export const codeLength = 6;

type CodeFieldProps = { value: string; onChange: (code: string) => void; wrong?: boolean };

/** Six boxes to look at and one field to type in, so paste and the phone's suggestion both work. */
export function CodeField({ value, onChange, wrong = false }: CodeFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const next = Math.min(value.length, codeLength - 1);

  return (
    <View>
      <View aria-hidden style={styles.boxes}>
        {Array.from({ length: codeLength }, (_, index) => {
          const active = focused && index === next;
          const edge = wrong ? 'statusErrorText' : active ? 'borderFocus' : 'borderDefault';
          return (
            <View
              key={index}
              style={[
                styles.box,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme[edge],
                  borderWidth: wrong || active ? 2 : 1,
                },
              ]}
            >
              <AppText kind="code" maxFontSizeMultiplier={1.4}>
                {value[index] ?? ' '}
              </AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        accessibilityLabel={`${String(codeLength)}-digit code`}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, codeLength))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        caretHidden
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: space[8] },
  box: {
    flex: 1,
    minHeight: 60,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { ...StyleSheet.absoluteFill, opacity: 0.01, color: 'transparent', outlineWidth: 0 },
});
