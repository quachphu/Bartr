import { Linking } from 'react-native';

/** What we promise everywhere. Change it only together with the people who answer. */
export const answerTime = 'usually within 2 days';

export const contactEmail = 'contact@bartrinc.com';

/** Opens the student's own mail app. Nothing is sent before the student presses send there. */
export async function writeToUs(subject: string): Promise<boolean> {
  try {
    await Linking.openURL(`mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`);
    return true;
  } catch {
    return false;
  }
}

/** The start page of the website leads to the early access list. */
export async function openWebsite(): Promise<void> {
  await Linking.openURL('https://bartrinc.com');
}
