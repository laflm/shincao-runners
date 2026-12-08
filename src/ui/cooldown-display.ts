/** What the attack button shows for a cooldown. Pure function: tested in tests/unit/attack-button.test.ts. */
export interface CooldownDisplay {
  ready: boolean;
  /** Seconds left with one decimal, rounded UP ("0.1" is the last value, never "0.0"); empty when ready. */
  text: string;
  /** Changes whenever the button must be redrawn (ring step, text or ready state). */
  key: number;
}

/** readiness: 0 = just used, 1 = ready. */
export function cooldownDisplay(readiness: number, secondsLeft: number): CooldownDisplay {
  if (readiness >= 1) return { ready: true, text: '', key: -1 };
  const tenths = Math.max(1, Math.ceil(secondsLeft * 10 - 1e-6));
  return { ready: false, text: (tenths / 10).toFixed(1), key: Math.round(readiness * 360) * 1000 + tenths };
}
