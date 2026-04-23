import type { Map as IMap, List } from 'immutable';
import type { z } from 'zod';

export interface FlagDef {
  type: 'string' | 'number' | 'boolean';
  required?: boolean;
  description?: string;
}

export interface ActionDef {
  description: string;
  flags: IMap<string, FlagDef>;
}

export interface ResourceDef {
  description: string;
  actions: IMap<string, ActionDef>;
}

export interface CommandsSpec {
  cli: { name: string; description: string; version: string };
  commands: IMap<string, ResourceDef>;
}

export type Handler<F extends z.ZodTypeAny = z.ZodTypeAny> = (
  flags: z.infer<F>,
) => Promise<unknown>;

export interface CommandEntry<F extends z.ZodTypeAny = z.ZodTypeAny> {
  command: string;
  action: string;
  flags: F;
  handler: Handler<F>;
}

export type Registry = List<CommandEntry>;
