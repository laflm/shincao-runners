import { describe, expect, it } from 'vitest';
import { cooldownDisplay } from '../../src/ui/cooldown-display';

describe('attack button cooldown text', () => {
  it('counts down in tenths rounded up and is empty once ready (never 0.0)', () => {
    expect(cooldownDisplay(0, 1.2).text).toBe('1.2');
    expect(cooldownDisplay(0.9, 0.12).text).toBe('0.2');
    expect(cooldownDisplay(0.99, 0.004).text).toBe('0.1');
    expect(cooldownDisplay(1, 0)).toEqual({ ready: true, text: '', key: -1 });
    for (let left = 1.2; left > 0; left -= 1 / 60) expect(cooldownDisplay(1 - left / 1.2, left).text === '0.0').toBe(false);
  });
  it('changes key when the ring, the text or the ready state changes', () => {
    expect(cooldownDisplay(0.98, 0.024).key === cooldownDisplay(1, 0).key).toBe(false);
    expect(cooldownDisplay(0.5, 0.6).key === cooldownDisplay(0.5, 0.5).key).toBe(false);
  });
});
