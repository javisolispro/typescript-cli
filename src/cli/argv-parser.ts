import { UsageError } from './errors.js';

export function parseFlags(tokens: ReadonlyArray<string>): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === undefined) continue;
    if (!t.startsWith('--')) {
      throw new UsageError(`Unexpected argument: ${t}`);
    }
    const eq = t.indexOf('=');
    if (eq !== -1) {
      out[t.slice(2, eq)] = t.slice(eq + 1);
      continue;
    }
    const key = t.slice(2);
    const next = tokens[i + 1];
    if (next === undefined || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i++;
    }
  }
  return out;
}
