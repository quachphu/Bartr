import { useLocalSearchParams } from 'expo-router';

import { PhotosScreen } from '@/features/listing/photos-screen';
import type { PhotoPart } from '@/lib/backend';

const parts: readonly PhotoPart[] = ['front', 'back', 'label', 'damage', 'more'];

export default function PhotosRoute() {
  const { only } = useLocalSearchParams<{ only?: string }>();
  return <PhotosScreen only={parts.find((part) => part === only)} />;
}
