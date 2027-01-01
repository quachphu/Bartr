import { useCameraPermissions } from 'expo-camera';
import { useEffect } from 'react';

/** Asks for the camera once, when the camera screen opens. "waiting" until the phone answered. */
export function useCameraAccess(): 'waiting' | 'on' | 'off' {
  const [permission, ask] = useCameraPermissions();
  const mayAsk = permission !== null && !permission.granted && permission.canAskAgain;
  const undecided = mayAsk && permission.status === 'undetermined';
  useEffect(() => {
    if (undecided) void ask();
  }, [undecided, ask]);
  if (permission === null || undecided) return 'waiting';
  return permission.granted ? 'on' : 'off';
}

// The camera measures light in steps of two. Below this, a room is so dark that colors look wrong.
const darkRoom = -1;

/** The light when the photo was taken. Not every phone tells us, and then we say nothing. */
export const isDark = (exif: Record<string, unknown> | undefined) =>
  typeof exif?.BrightnessValue === 'number' && exif.BrightnessValue < darkRoom;
