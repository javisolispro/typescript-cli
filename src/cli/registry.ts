import { List } from 'immutable';
import { makeReadApplicationHandler, readApplicationFlags } from '../handlers/applications/read.js';
import { deleteUserFlags, makeDeleteUserHandler } from '../handlers/users/delete.js';
import { makeReadUserHandler, readUserFlags } from '../handlers/users/read.js';
import type { CommandEntryBase, Registry, RegistryDeps } from './types.js';

export function buildRegistry(deps: RegistryDeps): Registry {
  return List<CommandEntryBase>([
    {
      command: 'users',
      action: 'read',
      flags: readUserFlags,
      handler: makeReadUserHandler(deps.readUser) as (flags: unknown) => Promise<unknown>,
    },
    {
      command: 'users',
      action: 'delete',
      flags: deleteUserFlags,
      handler: makeDeleteUserHandler(deps.deleteUser) as (flags: unknown) => Promise<unknown>,
    },
    {
      command: 'applications',
      action: 'read',
      flags: readApplicationFlags,
      handler: makeReadApplicationHandler(deps.readApplication) as (
        flags: unknown,
      ) => Promise<unknown>,
    },
  ]);
}
