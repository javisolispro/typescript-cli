import { describe, expect, it, vi } from 'vitest';
import { buildRegistry } from '../../../src/cli/registry';
import type { RegistryDeps } from '../../../src/cli/types';

function makeDeps(): RegistryDeps {
  return {
    readUser: {
      execute: vi.fn(async ({ id }) => ({ id, name: 'u' })),
    } as unknown as RegistryDeps['readUser'],
    deleteUser: { execute: vi.fn(async () => {}) } as unknown as RegistryDeps['deleteUser'],
    readApplication: {
      execute: vi.fn(async ({ id }) => ({ id, name: 'a' })),
    } as unknown as RegistryDeps['readApplication'],
  };
}

describe('buildRegistry', () => {
  it('registers the three expected (command, action) pairs', () => {
    const reg = buildRegistry(makeDeps());
    const keys = reg.map((e) => `${e.command}.${e.action}`).toArray();
    expect(keys).toEqual(['users.read', 'users.delete', 'applications.read']);
  });

  it('each entry has a zod schema and a handler function', () => {
    const reg = buildRegistry(makeDeps());
    for (const entry of reg) {
      expect(typeof entry.handler).toBe('function');
      expect(entry.flags).toBeDefined();
      expect(typeof (entry.flags as { safeParse: unknown }).safeParse).toBe('function');
    }
  });

  it('invoking users.read handler calls the injected use case', async () => {
    const deps = makeDeps();
    const reg = buildRegistry(deps);
    const entry = reg.find((e) => e.command === 'users' && e.action === 'read');
    if (!entry) throw new Error('entry missing');
    const result = await entry.handler({ id: '42' });
    expect(deps.readUser.execute).toHaveBeenCalledWith({ id: '42' });
    expect(result).toEqual({ id: '42', name: 'u' });
  });
});
