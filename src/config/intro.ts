/**
 * Story shown at the very first launch. Each entry is a text key of src/i18n/locales/*.ts.
 * The last screen gives the starter chain (CHAIN_SETTINGS.starter); then the character
 * creation opens, then the guided first run (src/config/tutorial.ts).
 */
export const INTRO = {
  /** false = no story: the starter chain is given silently. */
  enabled: true,
  slides: ['intro_1', 'intro_2', 'intro_3'] as const,
};
