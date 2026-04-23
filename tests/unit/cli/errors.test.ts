import { describe, expect, it } from 'vitest';
import { DriftError, UsageError } from '../../../src/cli/errors';

describe('UsageError', () => {
  it('carries message and is instanceof Error and UsageError', () => {
    const err = new UsageError('bad flag');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(UsageError);
    expect(err.message).toBe('bad flag');
    expect(err.kind).toBe('usage');
  });
});

describe('DriftError', () => {
  it('carries message and is instanceof Error and DriftError', () => {
    const err = new DriftError('mismatch');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(DriftError);
    expect(err.message).toBe('mismatch');
    expect(err.kind).toBe('drift');
  });
});
