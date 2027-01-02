import {
  isEligibleForAgeFeaturesAsync,
  requestAgeRangeAsync,
  requestAgeSignalsAccessAsync,
} from 'expo-age-range';

/**
 * What the Apple or Google account of this phone says. `verify`: Google wants to check the age first.
 * `unknown`: the phone cannot say it, the law does not apply, or the student does not share it.
 */
export type StoreAge = 'adult' | 'under' | 'verify' | 'unknown';

const grownUp = 18;

/**
 * California asks every app to use the age group of the store. Only the answer "under 18" changes something.
 * Nothing of it is saved or sent, and it never replaces our own question.
 */
export async function askStoreAge(): Promise<StoreAge> {
  try {
    const applies = await isEligibleForAgeFeaturesAsync().catch(() => null);
    if (applies === false) return 'unknown';
    const access = await requestAgeSignalsAccessAsync();
    if (access === 'VERIFICATION_REQUIRED') return 'verify';
    if (access === 'NOT_SHARED') return 'unknown';
    const { lowerBound, upperBound } = await requestAgeRangeAsync({ threshold1: grownUp });
    if (lowerBound !== null && lowerBound >= grownUp) return 'adult';
    return upperBound !== null && upperBound <= grownUp ? 'under' : 'unknown';
  } catch {
    return 'unknown';
  }
}
