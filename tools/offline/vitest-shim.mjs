// Minimal stand-in for Vitest, used only where Vitest cannot be installed.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
export { describe, it };
export function expect(actual) {
  return {
    toBe: (v) => assert.ok(Object.is(actual, v), `expected ${String(v)}, got ${String(actual)}`),
    toEqual: (v) => assert.deepStrictEqual(actual, v),
    toBeCloseTo: (v, digits = 2) => assert.ok(Math.abs(actual - v) < 10 ** -digits / 2, `${actual} not close to ${v}`),
    toBeGreaterThan: (v) => assert.ok(actual > v, `${actual} <= ${v}`),
    toBeGreaterThanOrEqual: (v) => assert.ok(actual >= v, `${actual} < ${v}`),
    toBeLessThan: (v) => assert.ok(actual < v, `${actual} >= ${v}`),
    toBeLessThanOrEqual: (v) => assert.ok(actual <= v, `${actual} > ${v}`),
  };
}
