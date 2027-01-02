import { contactEmail } from '@bartr/content';
import { Linking } from 'react-native';

/** What we promise everywhere. Change it only together with the people who answer. */
export const answerTime = 'usually within 2 days';

/** Opens the student's own mail app. Nothing is sent before the student presses send there. */
export async function writeToUs(subject: string): Promise<boolean> {
  try {
    await Linking.openURL(`mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`);
    return true;
  } catch {
    return false;
  }
}

export const websiteAddress = 'https://bartrinc.com';
/** The start page of the website leads to the early access list. */
export async function openWebsite(): Promise<void> {
  await Linking.openURL(websiteAddress);
}
