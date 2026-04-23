import { Set as ISet } from 'immutable';
import type { z } from 'zod';
import { DriftError } from './errors.js';
import type { CommandsSpec, Registry } from './types.js';

export class Dispatcher {
  constructor(
    private readonly spec: CommandsSpec,
    private readonly registry: Registry,
  ) {
    this.crossCheck();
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

  async run(_argv: ReadonlyArray<string>): Promise<void> {
    throw new Error('Dispatcher.run not implemented yet'); // Filled in Task 15
  }
}
