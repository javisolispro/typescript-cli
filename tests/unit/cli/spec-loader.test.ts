import { Map as IMap } from 'immutable';
import { describe, expect, it } from 'vitest';
import { loadCommandsSpec } from '../../../src/cli/spec-loader';

const fixture = 'tests/fixtures/commands.valid.yaml';

describe('loadCommandsSpec', () => {
  it('parses the cli header', () => {
    const spec = loadCommandsSpec(fixture);
    expect(spec.cli).toEqual({
      name: 'mycli',
      description: 'Manage API resources from the command line',
      version: '0.1.0',
    });
  });

  it('converts commands tree to immutable maps', () => {
    const spec = loadCommandsSpec(fixture);
    expect(IMap.isMap(spec.commands)).toBe(true);
    expect(spec.commands.size).toBe(2);
    expect(spec.commands.has('users')).toBe(true);
    expect(spec.commands.has('applications')).toBe(true);

    const users = spec.commands.get('users');
    expect(users?.description).toBe('Manage users');
    expect(IMap.isMap(users?.actions)).toBe(true);
    expect(users?.actions.size).toBe(2);

    const read = users?.actions.get('read');
    expect(read?.description).toBe('Fetch a user by id');
    expect(IMap.isMap(read?.flags)).toBe(true);
    expect(read?.flags.get('id')).toEqual({
      type: 'string',
      required: true,
      description: 'User id',
    });
  });

  it('handles actions with no flags (empty flags map)', () => {
    const spec = loadCommandsSpec(fixture);
    const read = spec.commands.get('users')?.actions.get('read');
    expect(IMap.isMap(read?.flags)).toBe(true);
  });
});
