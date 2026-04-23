import { Map as IMap, List } from 'immutable';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Dispatcher } from '../../../src/cli/dispatcher.js';
import { DriftError } from '../../../src/cli/errors.js';
import type { CommandEntryBase, CommandsSpec, FlagDef } from '../../../src/cli/types.js';

function makeSpec(commands: Record<string, Record<string, Record<string, FlagDef>>>): CommandsSpec {
  return {
    cli: { name: 'mycli', description: 'test', version: '0.0.0' },
    commands: IMap(
      Object.entries(commands).map(([cmdName, actions]) => [
        cmdName,
        {
          description: cmdName,
          actions: IMap(
            Object.entries(actions).map(([actName, flags]) => [
              actName,
              { description: actName, flags: IMap<string, FlagDef>(Object.entries(flags)) },
            ]),
          ),
        },
      ]),
    ),
  };
}

function makeEntry(
  command: string,
  action: string,
  flags: z.ZodObject<z.ZodRawShape>,
): CommandEntryBase {
  return {
    command,
    action,
    flags,
    handler: async () => undefined,
  };
}

describe('Dispatcher.crossCheck', () => {
  it('passes when spec and registry match exactly', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([makeEntry('users', 'read', z.object({ id: z.string() }))]);
    expect(() => new Dispatcher(spec, registry)).not.toThrow();
  });

  it('throws when spec declares a (command, action) not in registry', () => {
    const spec = makeSpec({
      users: {
        read: { id: { type: 'string', required: true } },
        delete: { id: { type: 'string', required: true } },
      },
    });
    const registry = List([makeEntry('users', 'read', z.object({ id: z.string() }))]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/users delete/);
  });

  it('throws when registry has an entry not declared in spec', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([
      makeEntry('users', 'read', z.object({ id: z.string() })),
      makeEntry('users', 'delete', z.object({ id: z.string() })),
    ]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/users delete/);
  });

  it('throws when flag names mismatch between spec and registry', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([makeEntry('users', 'read', z.object({ identifier: z.string() }))]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/flag mismatch/);
  });
});
