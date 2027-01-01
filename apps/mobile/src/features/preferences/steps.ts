import type { Href } from 'expo-router';

/**
 * The optional steps in order. Steps that are not built yet (photo, notifications) are not in this list,
 * so the step numbers are always right.
 */
export const preferenceSteps = ['sizes', 'style', 'places', 'times', 'visible'] as const;
export type PreferenceStep = (typeof preferenceSteps)[number];

/** Where a screen was opened: in the first setup, or to change one answer. */
export type Opened = 'setup' | 'change';

/** Opens one answer to change it. Back and Save return to the screen before. */
export const toChange = (page: 'sizes' | 'style' | 'places' | 'times' | 'visible'): Href => ({
  pathname: `/preferences/${page}`,
  params: { opened: 'change' },
});
