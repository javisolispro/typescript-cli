import type { CommandsSpec, FlagDef } from './types.js';

export function renderGlobalHelp(spec: CommandsSpec): string {
  const lines: string[] = [];
  lines.push(`${spec.cli.name} — ${spec.cli.description} (v${spec.cli.version})`);
  lines.push('');
  lines.push(`Usage: ${spec.cli.name} <command> <action> [flags]`);
  lines.push('');
  lines.push('Commands:');
  const width = maxKeyWidth(spec.commands.keySeq().toArray());
  spec.commands.forEach((resource, name) => {
    lines.push(`  ${pad(name, width)}  ${resource.description}`);
  });
  lines.push('');
  lines.push(`Run '${spec.cli.name} <command> --help' for actions on a resource.`);
  return lines.join('\n');
}

export function renderCommandHelp(spec: CommandsSpec, command: string): string {
  const resource = spec.commands.get(command);
  if (!resource) {
    throw new Error(`Unknown command '${command}'`);
  }
  const lines: string[] = [];
  lines.push(`${spec.cli.name} ${command} — ${resource.description}`);
  lines.push('');
  lines.push(`Usage: ${spec.cli.name} ${command} <action> [flags]`);
  lines.push('');
  lines.push('Actions:');
  const width = maxKeyWidth(resource.actions.keySeq().toArray());
  resource.actions.forEach((action, name) => {
    lines.push(`  ${pad(name, width)}  ${action.description}`);
  });
  lines.push('');
  lines.push(`Run '${spec.cli.name} ${command} <action> --help' for details.`);
  return lines.join('\n');
}

export function renderActionHelp(spec: CommandsSpec, command: string, action: string): string {
  const resource = spec.commands.get(command);
  if (!resource) throw new Error(`Unknown command '${command}'`);
  const act = resource.actions.get(action);
  if (!act) throw new Error(`Unknown action '${action}' for '${command}'`);

  const lines: string[] = [];
  lines.push(`${spec.cli.name} ${command} ${action} — ${act.description}`);
  lines.push('');
  lines.push(`Usage: ${spec.cli.name} ${command} ${action} [flags]`);

  if (act.flags.size > 0) {
    lines.push('');
    lines.push('Flags:');
    const names = act.flags.keySeq().toArray();
    const width = maxKeyWidth(names.map((n) => `--${n} <${typeLabel(act.flags.get(n))}>`));
    act.flags.forEach((flag, name) => {
      const left = `--${name} <${typeLabel(flag)}>`;
      const parts: string[] = [];
      if (flag.description) parts.push(flag.description);
      if (flag.required) parts.push('(required)');
      lines.push(`  ${pad(left, width)}  ${parts.join('  ')}`);
    });
  }

  return lines.join('\n');
}

function typeLabel(f: FlagDef | undefined): string {
  return f?.type ?? 'string';
}

function pad(s: string, width: number): string {
  return s + ' '.repeat(Math.max(0, width - s.length));
}

function maxKeyWidth(keys: ReadonlyArray<string>): number {
  return keys.reduce((max, k) => Math.max(max, k.length), 0);
}
