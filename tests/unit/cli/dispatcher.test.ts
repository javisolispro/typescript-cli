import { List } from 'immutable';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Dispatcher } from '../../../src/cli/dispatcher.js';
import { UsageError } from '../../../src/cli/errors.js';
import { loadCommandsSpec } from '../../../src/cli/spec-loader.js';
import type { CommandEntryBase } from '../../../src/cli/types.js';

const spec = loadCommandsSpec('tests/fixtures/commands.valid.yaml');

let stdout: string;
let _stderr: string;

function makeIO() {
  return {
    stdout: (s: string) => {
      stdout += s;
    },
    stderr: (s: string) => {
      _stderr += s;
    },
  };
}

function makeRegistry(
  handler: (flags: unknown) => Promise<unknown> = vi.fn(async () => ({ ok: true })),
) {
  const entries: CommandEntryBase[] = [
    { command: 'users', action: 'read', flags: z.object({ id: z.string() }), handler },
    {
      command: 'users',
      action: 'delete',
      flags: z.object({ id: z.string() }),
      handler: vi.fn(async () => ({ deleted: '1' })),
    },
    {
      command: 'applications',
      action: 'read',
      flags: z.object({ id: z.string() }),
      handler: vi.fn(async () => ({ id: '1', name: 'a' })),
    },
  ];
  return { registry: List(entries), handler };
}

beforeEach(() => {
  stdout = '';
  _stderr = '';
});

describe('Dispatcher.run', () => {
  it('prints general help and returns when argv is empty', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run([]);
    expect(stdout).toContain('mycli — Manage API resources');
    expect(stdout).toContain('users');
  });

  it('prints general help when first arg is --help', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run(['--help']);
    expect(stdout).toContain('Usage: mycli <command>');
  });

  it('prints the version when --version is passed', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run(['--version']);
    expect(stdout.trim()).toBe('0.1.0');
  });

  it('invokes the handler for valid (command, action, flags)', async () => {
    const { registry, handler } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run(['users', 'read', '--id', '42']);
    expect(handler).toHaveBeenCalledWith({ id: '42' });
    expect(JSON.parse(stdout)).toEqual({ ok: true });
  });

  it('throws UsageError on unknown command with suggestion', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['uesrs', 'read', '--id', '1'])).rejects.toThrow(UsageError);
    await expect(dispatcher.run(['uesrs', 'read', '--id', '1'])).rejects.toThrow(
      /Did you mean 'users'/,
    );
  });

  it('throws UsageError when command is unknown with no close match', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['xyz', 'read'])).rejects.toThrow(/Unknown command 'xyz'/);
  });

  it('prints command-level help on `<cmd> --help`', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run(['users', '--help']);
    expect(stdout).toContain('mycli users — Manage users');
    expect(stdout).toContain('read');
    expect(stdout).toContain('delete');
  });

  it('throws UsageError when action is missing', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users'])).rejects.toThrow(/Expected action for 'users'/);
  });

  it('throws UsageError on unknown action with suggestion', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users', 'raed', '--id', '1'])).rejects.toThrow(
      /Did you mean 'read'/,
    );
  });

  it('prints action-level help on `<cmd> <act> --help`', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await dispatcher.run(['users', 'read', '--help']);
    expect(stdout).toContain('mycli users read — Fetch a user by id');
    expect(stdout).toContain('--id');
  });

  it('throws UsageError when required flag is missing', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users', 'read'])).rejects.toThrow(UsageError);
    await expect(dispatcher.run(['users', 'read'])).rejects.toThrow(/Invalid flags/);
  });

  it('throws UsageError on unexpected positional after action', async () => {
    const { registry } = makeRegistry();
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users', 'read', 'positional', '--id', '1'])).rejects.toThrow(
      /Unexpected argument/,
    );
  });

  it('propagates handler errors (not converted to UsageError)', async () => {
    const { registry } = makeRegistry(
      vi.fn(async () => {
        throw new Error('boom');
      }),
    );
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users', 'read', '--id', '1'])).rejects.toThrow('boom');
  });
});
