import { File, Paths } from 'expo-file-system';
import { Linking, Platform, Share } from 'react-native';

import type { Plan } from './backend';
import { calendarFile, calendarLink, friendWords } from './exchange-words';

/** The phone opens its own list of apps. BARTR never sees who receives it. */
export const tellFriend = (plan: Plan, name: string) =>
  Share.share({ message: friendWords(plan, name) });

/** On an iPhone the calendar of the phone, and Google Calendar everywhere else. */
export async function addToCalendar(plan: Plan, name: string, title?: string): Promise<void> {
  if (Platform.OS !== 'ios') {
    await Linking.openURL(calendarLink(plan, name, title));
    return;
  }
  const file = new File(Paths.cache, 'meetup.ics');
  file.create({ overwrite: true });
  file.writeSync(calendarFile(plan, name, title));
  await Share.share({ url: file.uri });
}

/** Opens a map outside of BARTR. It learns the name of the public place, and nothing else. */
export const openMap = (plan: Plan, campus: string) =>
  Linking.openURL(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${plan.place.name} ${campus}`)}`,
  );
