import { Set as ISet } from 'immutable';
import type { z } from 'zod';
import { parseFlags } from './argv-parser.js';
import { DriftError, UsageError } from './errors.js';
import { renderActionHelp, renderCommandHelp, renderGlobalHelp } from './help.js';
import { suggest } from './suggest.js';
import type { CommandEntryBase, CommandsSpec, Registry } from './types.js';

export interface DispatcherIO {
  stdout: (chunk: string) => void;
  stderr: (chunk: string) => void;
}

const DEFAULT_IO: DispatcherIO = {
  stdout: (s) => process.stdout.write(s),
  stderr: (s) => process.stderr.write(s),
};

export class Dispatcher {
  private readonly io: DispatcherIO;

  constructor(
    private readonly spec: CommandsSpec,
    private readonly registry: Registry,
    io: DispatcherIO = DEFAULT_IO,
  ) {
    this.io = io;
    this.crossCheck();
  }

  async run(argv: ReadonlyArray<string>): Promise<void> {
    // Early exits
    if (argv.length === 0 || argv[0] === '--help') {
      this.io.stdout(`${renderGlobalHelp(this.spec)}\n`);
      return;
    }
    if (argv[0] === '--version') {
      this.io.stdout(`${this.spec.cli.version}\n`);
      return;
    }

    // Command resolution
    const command = argv[0];
    if (command === undefined) {
      this.io.stdout(`${renderGlobalHelp(this.spec)}\n`);
      return;
    }
    if (!this.spec.commands.has(command)) {
      const suggestion = suggest(command, this.spec.commands.keySeq().toArray());
      const hint = suggestion ? ` Did you mean '${suggestion}'?` : '';
      throw new UsageError(`Unknown command '${command}'.${hint}`);
    }
    if (argv[1] === '--help') {
      this.io.stdout(`${renderCommandHelp(this.spec, command)}\n`);
      return;
    }

    // Action resolution
    const action = argv[1];
    const resource = this.spec.commands.get(command);
    if (action === undefined) {
      const available = resource?.actions.keySeq().toArray().join(', ') ?? '';
      throw new UsageError(`Expected action for '${command}'. Available: ${available}`);
    }
    if (!resource?.actions.has(action)) {
      const candidates = resource?.actions.keySeq().toArray() ?? [];
      const suggestion = suggest(action, candidates);
      const hint = suggestion ? ` Did you mean '${suggestion}'?` : '';
      throw new UsageError(`Unknown action '${action}' for '${command}'.${hint}`);
    }
    if (argv[2] === '--help') {
      this.io.stdout(`${renderActionHelp(this.spec, command, action)}\n`);
      return;
    }

    // Flag parsing + validation
    const entry = this.registry.find(
      (e): e is CommandEntryBase => e.command === command && e.action === action,
    );
    if (!entry) {
      throw new UsageError(`No handler registered for '${command} ${action}'`);
    }

    const rawFlags = parseFlags(argv.slice(2));
    const schema = entry.flags as z.ZodObject<z.ZodRawShape>;
    const known = ISet(Object.keys(schema.shape));
    for (const key of Object.keys(rawFlags)) {
      if (!known.has(key)) {
        const suggestion = suggest(key, known.toArray());
        const hint = suggestion ? ` Did you mean '--${suggestion}'?` : '';
        throw new UsageError(`Unknown flag '--${key}' for '${command} ${action}'.${hint}`);
      }
    }

    const result = schema.safeParse(rawFlags);
    if (!result.success) {
      const issues = result.error.issues
        .map((i) => `  --${i.path.join('.')}: ${i.message}`)
        .join('\n');
      throw new UsageError(
        `Invalid flags for '${command} ${action}':\n${issues}\n\n` +
          `Try '${this.spec.cli.name} ${command} ${action} --help'`,
      );
    }

    // Invocation
    const handlerResult = await entry.handler(result.data);
    if (handlerResult !== undefined) {
      this.io.stdout(`${JSON.stringify(handlerResult, null, 2)}\n`);
    }
  }

  private crossCheck(): void {
    const drift: string[] = [];

    this.spec.commands.forEach((resource, cmdName) => {
      resource.actions.forEach((action, actName) => {
        const entry = this.registry.find((e) => e.command === cmdName && e.action === actName);
        if (!entry) {
          drift.push(`spec declares '${cmdName} ${actName}' but no handler is registered`);
          return;
        }
        const specFlagNames = ISet(action.flags.keys());
        const zodFlagNames = ISet(Object.keys((entry.flags as z.ZodObject<z.ZodRawShape>).shape));
        if (!specFlagNames.equals(zodFlagNames)) {
          drift.push(
            `'${cmdName} ${actName}' flag mismatch: ` +
              `spec=[${specFlagNames.sort().join(',')}] registry=[${zodFlagNames.sort().join(',')}]`,
          );
        }
      });
    });

    this.registry.forEach((entry) => {
      const resource = this.spec.commands.get(entry.command);
      const action = resource?.actions.get(entry.action);
      if (!action) {
        drift.push(
          `registry has '${entry.command} ${entry.action}' but it is not declared in spec`,
        );
      }
    });

    if (drift.length > 0) {
      throw new DriftError(`Spec/registry drift:\n  - ${drift.join('\n  - ')}`);
    }
  }
}
