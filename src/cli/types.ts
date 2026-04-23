import type { Map as IMap, List } from 'immutable';
import type { z } from 'zod';
import type { ReadApplicationUseCase } from '../core/application/applications/read-application.usecase.js';
import type { DeleteUserUseCase } from '../core/application/users/delete-user.usecase.js';
import type { ReadUserUseCase } from '../core/application/users/read-user.usecase.js';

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

export interface CommandEntryBase {
  command: string;
  action: string;
  flags: z.ZodTypeAny;
  handler: (flags: unknown) => Promise<unknown>;
}

export type Registry = List<CommandEntryBase>;

export interface RegistryDeps {
  readUser: ReadUserUseCase;
  deleteUser: DeleteUserUseCase;
  readApplication: ReadApplicationUseCase;
}
