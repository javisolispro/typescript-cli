import fs from 'node:fs';
import { Map as IMap } from 'immutable';
import { parse as parseYaml } from 'yaml';
import type { ActionDef, CommandsSpec, FlagDef, ResourceDef } from './types.js';

interface RawFlag {
  type: 'string' | 'number' | 'boolean';
  required?: boolean;
  description?: string;
}

interface RawAction {
  description: string;
  flags?: Record<string, RawFlag>;
}

interface RawResource {
  description: string;
  actions: Record<string, RawAction>;
}

interface RawSpec {
  cli: { name: string; description: string; version: string };
  commands: Record<string, RawResource>;
}

export function loadCommandsSpec(path = 'commands.yaml'): CommandsSpec {
  const raw = parseYaml(fs.readFileSync(path, 'utf8')) as RawSpec;

  const commands = IMap(
    Object.entries(raw.commands).map(([cmdName, cmd]): [string, ResourceDef] => {
      const actions = IMap(
        Object.entries(cmd.actions).map(([actName, act]): [string, ActionDef] => {
          const flags = IMap<string, FlagDef>(Object.entries(act.flags ?? {}));
          return [actName, { description: act.description, flags }];
        }),
      );
      return [cmdName, { description: cmd.description, actions }];
    }),
  );

  return { cli: raw.cli, commands };
}
