import { radius, type IconName } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';

type SealProps = { icon: IconName; done?: boolean };

/** The round mark of an empty screen, or of something that is finished. */
export function Seal({ icon, done = false }: SealProps) {
  const theme = useTheme();
  return (
    <View
      aria-hidden
      style={[
        styles.seal,
        done
          ? {
              backgroundColor: theme.statusSuccessBg,
              borderColor: theme.statusSuccessText,
              borderWidth: 1,
            }
          : { borderColor: theme.borderStitch, borderWidth: 1.5, borderStyle: 'dashed' },
      ]}
    >
      <Icon
        name={icon}
        size={done ? 40 : 32}
        color={done ? 'statusSuccessText' : 'textSecondary'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  seal: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
