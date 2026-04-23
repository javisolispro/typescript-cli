import { describe, expect, it } from 'vitest';
import { suggest } from '../../../src/cli/suggest';

describe('suggest', () => {
  it('returns closest candidate within default threshold', () => {
    expect(suggest('uesrs', ['users', 'applications'])).toBe('users');
  });

  it('returns undefined when no candidate is within threshold', () => {
    expect(suggest('xyz', ['users', 'applications'])).toBeUndefined();
  });

  it('returns exact match when input matches a candidate', () => {
    expect(suggest('users', ['users', 'applications'])).toBe('users');
  });

  it('returns undefined for empty candidates', () => {
    expect(suggest('users', [])).toBeUndefined();
  });

  it('prefers closer match when multiple are in threshold', () => {
    // "dele" is distance 2 from "delete" and distance 5 from "describe"
    expect(suggest('dele', ['delete', 'describe'])).toBe('delete');
  });

  it('respects custom threshold', () => {
    expect(suggest('xyz', ['users'], 10)).toBe('users');
    expect(suggest('xyz', ['users'], 1)).toBeUndefined();
  });
});
