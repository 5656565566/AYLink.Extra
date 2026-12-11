import { describe, expect, it } from 'vitest';
import { createVideoRecoveryScope } from './videoRecoveryScope';

describe('video recovery scope', () => {
  it('allows a single recovery and invalidates old work when frames resume', () => {
    const scope = createVideoRecoveryScope();
    const older = scope.begin(() => true)!;
    expect(scope.begin(() => true)).toBeNull();
    expect(older()).toBe(true);
    scope.cancel();
    const newer = scope.begin(() => true)!;
    expect(older()).toBe(false);
    expect(newer()).toBe(true);
  });

  it('rejects decisions from a replaced connection', () => {
    const scope = createVideoRecoveryScope();
    let connectionId = 1;
    const current = scope.begin(() => connectionId === 1)!;
    connectionId++;
    expect(current()).toBe(false);
  });
});
