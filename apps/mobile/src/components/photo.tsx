import { radius } from '@bartr/design-tokens';
import { Image, type ImageProps } from 'expo-image';
import type { DimensionValue } from 'react-native';

type PhotoProps = {
  source: ImageProps['source'];
  /** What the picture shows. Leave it out only when the words beside it say the same. */
  alt?: string;
  width?: DimensionValue;
  /** Width divided by height. */
  shape?: number;
  corner?: keyof typeof radius;
};

export function Photo({ source, alt, width = '100%', shape = 4 / 5, corner = 'sm' }: PhotoProps) {
  return (
    <Image
      source={source}
      // In a browser expo-image forgets `alt`, and knows only this name for it.
      accessibilityLabel={alt ?? ''}
      aria-hidden={alt === undefined}
      contentFit="cover"
      transition={0}
      style={{ width, aspectRatio: shape, borderRadius: radius[corner] }}
    />
  );
}
