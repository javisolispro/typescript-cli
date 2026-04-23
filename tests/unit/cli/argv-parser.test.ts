import { describe, expect, it } from 'vitest';
import { parseFlags } from '../../../src/cli/argv-parser';
import { UsageError } from '../../../src/cli/errors';

describe('parseFlags', () => {
  it('returns empty object for no tokens', () => {
    expect(parseFlags([])).toEqual({});
  });

  it('parses --key value form', () => {
    expect(parseFlags(['--id', '123'])).toEqual({ id: '123' });
  });

  it('parses --key=value form', () => {
    expect(parseFlags(['--id=123'])).toEqual({ id: '123' });
  });

  it('treats --flag with no following value as boolean true', () => {
    expect(parseFlags(['--force'])).toEqual({ force: true });
  });

  it('treats --flag followed by another --flag as boolean true', () => {
    expect(parseFlags(['--force', '--id', '1'])).toEqual({ force: true, id: '1' });
  });

  it('parses mixed forms together', () => {
    expect(parseFlags(['--id=1', '--name', 'alice', '--force'])).toEqual({
      id: '1',
      name: 'alice',
      force: true,
    });
  });

  it('allows empty value via --key=', () => {
    expect(parseFlags(['--id='])).toEqual({ id: '' });
  });

  it('throws UsageError on unexpected positional token', () => {
    expect(() => parseFlags(['positional'])).toThrow(UsageError);
    expect(() => parseFlags(['positional'])).toThrow('Unexpected argument: positional');
  });
});
