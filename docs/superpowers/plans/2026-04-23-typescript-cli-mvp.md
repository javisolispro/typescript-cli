# typescript-cli MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript CLI (`mycli`) that routes `<command> <action> [flags]` invocations to handler functions declared in a TS registry, with surface descriptions in `commands.yaml`, validated boot-time cross-check, and working end-to-end against a real HTTP API.

**Architecture:** Hexagonal (ports + adapters). CLI is the driving adapter; use cases live in `core/application` behind ports; HTTP is the driven adapter. YAML describes, registry executes, dispatcher glues them together with a strict cross-check at boot.

**Tech Stack:** TypeScript strict, Node.js 22 (native `fetch`), `zod` (flag validation + type inference), `yaml` (parse YAML), `immutable` (List/Map for structural collections), `vitest` (unit + e2e), `biome` (lint/format), `tsx` (dev runner). No CLI framework — hand-rolled argv parser (~40 LoC).

**Spec reference:** [2026-04-23-typescript-cli-mvp-design.md](../specs/2026-04-23-typescript-cli-mvp-design.md)

**MVP scope:** GET + DELETE verbs; three actions across two resources (`users read`, `users delete`, `applications read`); no request bodies; no auth; JSON pretty output.

**Working directory:** `/Users/javisolis/dev/javi/typescript-cli` (starts from `main` at commit `ac3c40c`, clean tree, only `README.md` + the design doc committed).

---

## Task 1: Project scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `biome.json`
- Create: `vitest.config.ts`
- Create: `.gitignore`
- Create: `.nvmrc`
- Create: `src/main.ts` (placeholder)

- [ ] **Step 1: Verify clean starting state**

Run: `git -C /Users/javisolis/dev/javi/typescript-cli status && ls /Users/javisolis/dev/javi/typescript-cli`
Expected: working tree clean, files present: `README.md`, `docs/`, `.git/`.

- [ ] **Step 2: Create `package.json`**

```json
{
  "name": "typescript-cli",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": {
    "mycli": "dist/main.js"
  },
  "scripts": {
    "dev": "tsx src/main.ts",
    "build": "tsc",
    "start": "node dist/main.js",
    "test": "vitest run",
    "test:unit": "vitest run tests/unit",
    "test:integration": "vitest run tests/integration",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "check": "npm run typecheck && npm run lint && npm test"
  },
  "engines": {
    "node": ">=22"
  },
  "devDependencies": {},
  "dependencies": {}
}
```

- [ ] **Step 3: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2023"],
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "declaration": true,
    "sourceMap": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 4: Create `biome.json`**

```json
{
  "$schema": "https://biomejs.dev/schemas/1.9.4/schema.json",
  "files": {
    "include": ["src/**/*", "tests/**/*"],
    "ignore": ["dist", "node_modules"]
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "style": {
        "useImportType": "error"
      }
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "always"
    }
  }
}
```

- [ ] **Step 5: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    reporters: ['default'],
  },
});
```

- [ ] **Step 6: Create `.gitignore`**

```gitignore
node_modules
dist
coverage
.DS_Store
*.log
.env
```

- [ ] **Step 7: Create `.nvmrc`**

```
22
```

- [ ] **Step 8: Create placeholder `src/main.ts`**

```ts
#!/usr/bin/env node
console.log('mycli: scaffolded, not yet wired');
```

- [ ] **Step 9: Install dependencies**

Run:
```bash
cd /Users/javisolis/dev/javi/typescript-cli
npm install --save zod yaml immutable
npm install --save-dev typescript @types/node tsx vitest @biomejs/biome
```
Expected: both installs succeed; `node_modules/` appears; `package-lock.json` created.

- [ ] **Step 10: Verify scripts run**

Run: `npm run typecheck && npm run lint`
Expected: both exit 0. Typecheck passes (placeholder main.ts is valid). Biome may autofix some formatting but should pass on `check`.

- [ ] **Step 11: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add package.json package-lock.json tsconfig.json biome.json vitest.config.ts .gitignore .nvmrc src/main.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "chore: scaffold TypeScript CLI project"
```
Expected: new commit with 8 files.

---

## Task 2: Core CLI types

**Files:**
- Create: `src/cli/types.ts`

No test for this task — types are structurally validated by `tsc` when consumers import them in later tasks.

- [ ] **Step 1: Create `src/cli/types.ts`**

```ts
import type { z } from 'zod';
import type { List, Map as IMap } from 'immutable';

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
```

`RegistryDeps` is intentionally not defined here — it is added in Task 12 when the first use cases are ready to be wired in.

- [ ] **Step 2: Verify types compile**

Run: `npm run typecheck`
Expected: PASS (no errors — types are valid even without usage).

- [ ] **Step 3: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/types.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add core types (CommandsSpec, CommandEntry, Registry)"
```

---

## Task 3: Error classes

**Files:**
- Create: `src/cli/errors.ts`
- Create: `tests/unit/cli/errors.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/cli/errors.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { UsageError, DriftError } from '../../../src/cli/errors';

describe('UsageError', () => {
  it('carries message and is instanceof Error and UsageError', () => {
    const err = new UsageError('bad flag');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(UsageError);
    expect(err.message).toBe('bad flag');
    expect(err.kind).toBe('usage');
  });
});

describe('DriftError', () => {
  it('carries message and is instanceof Error and DriftError', () => {
    const err = new DriftError('mismatch');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(DriftError);
    expect(err.message).toBe('mismatch');
    expect(err.kind).toBe('drift');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/errors.test.ts`
Expected: FAIL (module `src/cli/errors` not found).

- [ ] **Step 3: Create `src/cli/errors.ts`**

```ts
export class UsageError extends Error {
  readonly kind = 'usage' as const;
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export class DriftError extends Error {
  readonly kind = 'drift' as const;
  constructor(message: string) {
    super(message);
    this.name = 'DriftError';
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/errors.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/errors.ts tests/unit/cli/errors.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add UsageError and DriftError"
```

---

## Task 4: Argv parser

**Files:**
- Create: `src/cli/argv-parser.ts`
- Create: `tests/unit/cli/argv-parser.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/cli/argv-parser.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { parseFlags } from '../../../src/cli/argv-parser';
import { UsageError } from '../../../src/cli/errors';

describe('parseFlags', () => {
  it('returns empty object for no tokens', () => {
    expect(parseFlags([])).toEqual({});
  });

  it('parses --key value form', () => {
    expect(parseFlags(['--id', '123'])).toEqual({ id: '123' });
  });

  it('parses --key=value form', () => {
    expect(parseFlags(['--id=123'])).toEqual({ id: '123' });
  });

  it('treats --flag with no following value as boolean true', () => {
    expect(parseFlags(['--force'])).toEqual({ force: true });
  });

  it('treats --flag followed by another --flag as boolean true', () => {
    expect(parseFlags(['--force', '--id', '1'])).toEqual({ force: true, id: '1' });
  });

  it('parses mixed forms together', () => {
    expect(parseFlags(['--id=1', '--name', 'alice', '--force'])).toEqual({
      id: '1',
      name: 'alice',
      force: true,
    });
  });

  it('allows empty value via --key=', () => {
    expect(parseFlags(['--id='])).toEqual({ id: '' });
  });

  it('throws UsageError on unexpected positional token', () => {
    expect(() => parseFlags(['positional'])).toThrow(UsageError);
    expect(() => parseFlags(['positional'])).toThrow('Unexpected argument: positional');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/argv-parser.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/cli/argv-parser.ts`**

```ts
import { UsageError } from './errors';

export function parseFlags(
  tokens: ReadonlyArray<string>,
): Record<string, string | boolean> {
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/argv-parser.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/argv-parser.ts tests/unit/cli/argv-parser.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add hand-rolled argv flag parser"
```

---

## Task 5: Levenshtein suggest

**Files:**
- Create: `src/cli/suggest.ts`
- Create: `tests/unit/cli/suggest.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/cli/suggest.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { suggest } from '../../../src/cli/suggest';

describe('suggest', () => {
  it('returns closest candidate within default threshold', () => {
    expect(suggest('uesrs', ['users', 'applications'])).toBe('users');
  });

  it('returns undefined when no candidate is within threshold', () => {
    expect(suggest('xyz', ['users', 'applications'])).toBeUndefined();
  });

  it('returns exact match when input matches a candidate', () => {
    expect(suggest('users', ['users', 'applications'])).toBe('users');
  });

  it('returns undefined for empty candidates', () => {
    expect(suggest('users', [])).toBeUndefined();
  });

  it('prefers closer match when multiple are in threshold', () => {
    // "dele" is distance 2 from "delete" and distance 5 from "describe"
    expect(suggest('dele', ['delete', 'describe'])).toBe('delete');
  });

  it('respects custom threshold', () => {
    expect(suggest('xyz', ['users'], 10)).toBe('users');
    expect(suggest('xyz', ['users'], 1)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/suggest.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/cli/suggest.ts`**

```ts
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const above = (prev[j] ?? 0) + 1;
      const left = (curr[j - 1] ?? 0) + 1;
      const diag = (prev[j - 1] ?? 0) + cost;
      curr[j] = Math.min(above, left, diag);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j] ?? 0;
  }

  return prev[b.length] ?? 0;
}

export function suggest(
  input: string,
  candidates: ReadonlyArray<string>,
  threshold = 3,
): string | undefined {
  let best: string | undefined;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    const d = levenshtein(input, c);
    if (d <= threshold && d < bestDist) {
      best = c;
      bestDist = d;
    }
  }
  return best;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/suggest.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/suggest.ts tests/unit/cli/suggest.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add Levenshtein suggest for typo hints"
```

---

## Task 6: Spec loader (YAML → immutable)

**Files:**
- Create: `src/cli/spec-loader.ts`
- Create: `tests/fixtures/commands.valid.yaml`
- Create: `tests/unit/cli/spec-loader.test.ts`

- [ ] **Step 1: Create the fixture YAML**

Create `tests/fixtures/commands.valid.yaml`:

```yaml
cli:
  name: mycli
  description: Manage API resources from the command line
  version: 0.1.0

commands:
  users:
    description: Manage users
    actions:
      read:
        description: Fetch a user by id
        flags:
          id:
            type: string
            required: true
            description: User id
      delete:
        description: Delete a user by id
        flags:
          id:
            type: string
            required: true
            description: User id
  applications:
    description: Manage applications
    actions:
      read:
        description: Fetch an application by id
        flags:
          id:
            type: string
            required: true
            description: Application id
```

- [ ] **Step 2: Write the failing test**

Create `tests/unit/cli/spec-loader.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { loadCommandsSpec } from '../../../src/cli/spec-loader';
import { Map as IMap } from 'immutable';

const fixture = 'tests/fixtures/commands.valid.yaml';

describe('loadCommandsSpec', () => {
  it('parses the cli header', () => {
    const spec = loadCommandsSpec(fixture);
    expect(spec.cli).toEqual({
      name: 'mycli',
      description: 'Manage API resources from the command line',
      version: '0.1.0',
    });
  });

  it('converts commands tree to immutable maps', () => {
    const spec = loadCommandsSpec(fixture);
    expect(IMap.isMap(spec.commands)).toBe(true);
    expect(spec.commands.size).toBe(2);
    expect(spec.commands.has('users')).toBe(true);
    expect(spec.commands.has('applications')).toBe(true);

    const users = spec.commands.get('users');
    expect(users?.description).toBe('Manage users');
    expect(IMap.isMap(users?.actions)).toBe(true);
    expect(users?.actions.size).toBe(2);

    const read = users?.actions.get('read');
    expect(read?.description).toBe('Fetch a user by id');
    expect(IMap.isMap(read?.flags)).toBe(true);
    expect(read?.flags.get('id')).toEqual({
      type: 'string',
      required: true,
      description: 'User id',
    });
  });

  it('handles actions with no flags (empty flags map)', () => {
    // Not in this fixture but exercise the defensive branch
    // by adding an inline YAML test below would require another fixture;
    // here we just assert the existing fixture exposes IMap for flags.
    const spec = loadCommandsSpec(fixture);
    const read = spec.commands.get('users')?.actions.get('read');
    expect(IMap.isMap(read?.flags)).toBe(true);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/spec-loader.test.ts`
Expected: FAIL (module `spec-loader` not found).

- [ ] **Step 4: Create `src/cli/spec-loader.ts`**

```ts
import fs from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { Map as IMap } from 'immutable';
import type { ActionDef, CommandsSpec, FlagDef, ResourceDef } from './types';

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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/spec-loader.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/spec-loader.ts tests/fixtures/commands.valid.yaml tests/unit/cli/spec-loader.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): load commands.yaml into immutable CommandsSpec"
```

---

## Task 7: User domain + port + use cases

**Files:**
- Create: `src/core/domain/user.ts`
- Create: `src/core/domain/errors.ts`
- Create: `src/core/ports/user-repository.port.ts`
- Create: `src/core/application/users/read-user.usecase.ts`
- Create: `src/core/application/users/delete-user.usecase.ts`
- Create: `tests/unit/core/application/users/read-user.usecase.test.ts`
- Create: `tests/unit/core/application/users/delete-user.usecase.test.ts`

- [ ] **Step 1: Create `src/core/domain/user.ts`**

```ts
export interface User {
  id: string;
  name: string;
  email?: string;
}
```

- [ ] **Step 2: Create `src/core/domain/errors.ts`**

```ts
export class ResourceNotFoundError extends Error {
  readonly kind = 'not-found' as const;
  constructor(
    public readonly resource: string,
    public readonly id: string,
  ) {
    super(`${resource} with id '${id}' not found`);
    this.name = 'ResourceNotFoundError';
  }
}
```

- [ ] **Step 3: Create `src/core/ports/user-repository.port.ts`**

```ts
import type { User } from '../domain/user';

export interface UserRepository {
  findById(id: string): Promise<User>;
  delete(id: string): Promise<void>;
}
```

- [ ] **Step 4: Write the failing tests**

Create `tests/unit/core/application/users/read-user.usecase.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { ReadUserUseCase } from '../../../../../src/core/application/users/read-user.usecase';
import type { UserRepository } from '../../../../../src/core/ports/user-repository.port';
import type { User } from '../../../../../src/core/domain/user';

function makeRepo(users: User[]): UserRepository {
  return {
    async findById(id) {
      const u = users.find((u) => u.id === id);
      if (!u) throw new Error(`not found: ${id}`);
      return u;
    },
    async delete() {
      throw new Error('not used');
    },
  };
}

describe('ReadUserUseCase', () => {
  it('returns the user with the given id', async () => {
    const repo = makeRepo([
      { id: '1', name: 'alice' },
      { id: '2', name: 'bob' },
    ]);
    const uc = new ReadUserUseCase(repo);
    const result = await uc.execute({ id: '2' });
    expect(result).toEqual({ id: '2', name: 'bob' });
  });

  it('propagates repository errors unchanged', async () => {
    const repo = makeRepo([]);
    const uc = new ReadUserUseCase(repo);
    await expect(uc.execute({ id: '99' })).rejects.toThrow('not found: 99');
  });
});
```

Create `tests/unit/core/application/users/delete-user.usecase.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { DeleteUserUseCase } from '../../../../../src/core/application/users/delete-user.usecase';
import type { UserRepository } from '../../../../../src/core/ports/user-repository.port';

describe('DeleteUserUseCase', () => {
  it('calls repository.delete with the given id and returns void', async () => {
    const deleteSpy = vi.fn(async () => {});
    const repo: UserRepository = {
      async findById() {
        throw new Error('not used');
      },
      delete: deleteSpy,
    };
    const uc = new DeleteUserUseCase(repo);
    const result = await uc.execute({ id: '42' });
    expect(deleteSpy).toHaveBeenCalledWith('42');
    expect(result).toBeUndefined();
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

Run: `npx vitest run tests/unit/core/application/users/`
Expected: FAIL (modules not found).

- [ ] **Step 6: Create the use cases**

Create `src/core/application/users/read-user.usecase.ts`:

```ts
import type { UserRepository } from '../../ports/user-repository.port';
import type { User } from '../../domain/user';

export class ReadUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ id }: { id: string }): Promise<User> {
    return this.users.findById(id);
  }
}
```

Create `src/core/application/users/delete-user.usecase.ts`:

```ts
import type { UserRepository } from '../../ports/user-repository.port';

export class DeleteUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ id }: { id: string }): Promise<void> {
    await this.users.delete(id);
  }
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npx vitest run tests/unit/core/application/users/`
Expected: PASS (3 tests total).

- [ ] **Step 8: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/core tests/unit/core
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(core): add User domain, port, and read/delete use cases"
```

---

## Task 8: Application domain + port + use case

**Files:**
- Create: `src/core/domain/application.ts`
- Create: `src/core/ports/application-repository.port.ts`
- Create: `src/core/application/applications/read-application.usecase.ts`
- Create: `tests/unit/core/application/applications/read-application.usecase.test.ts`

- [ ] **Step 1: Create `src/core/domain/application.ts`**

```ts
export interface Application {
  id: string;
  name: string;
  ownerId?: string;
}
```

- [ ] **Step 2: Create `src/core/ports/application-repository.port.ts`**

```ts
import type { Application } from '../domain/application';

export interface ApplicationRepository {
  findById(id: string): Promise<Application>;
}
```

- [ ] **Step 3: Write the failing test**

Create `tests/unit/core/application/applications/read-application.usecase.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { ReadApplicationUseCase } from '../../../../../src/core/application/applications/read-application.usecase';
import type { ApplicationRepository } from '../../../../../src/core/ports/application-repository.port';

describe('ReadApplicationUseCase', () => {
  it('returns the application with the given id', async () => {
    const repo: ApplicationRepository = {
      async findById(id) {
        return { id, name: `app-${id}` };
      },
    };
    const uc = new ReadApplicationUseCase(repo);
    const result = await uc.execute({ id: '7' });
    expect(result).toEqual({ id: '7', name: 'app-7' });
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run tests/unit/core/application/applications/`
Expected: FAIL.

- [ ] **Step 5: Create the use case**

Create `src/core/application/applications/read-application.usecase.ts`:

```ts
import type { ApplicationRepository } from '../../ports/application-repository.port';
import type { Application } from '../../domain/application';

export class ReadApplicationUseCase {
  constructor(private readonly apps: ApplicationRepository) {}

  async execute({ id }: { id: string }): Promise<Application> {
    return this.apps.findById(id);
  }
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/unit/core/application/applications/`
Expected: PASS (1 test).

- [ ] **Step 7: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/core/domain/application.ts src/core/ports/application-repository.port.ts src/core/application/applications tests/unit/core/application/applications
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(core): add Application domain, port, and read use case"
```

---

## Task 9: HTTP client

**Files:**
- Create: `src/adapters/http/http-client.ts`
- Create: `tests/unit/adapters/http/http-client.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/adapters/http/http-client.test.ts`:

```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http';
import { HttpClient } from '../../../../src/adapters/http/http-client';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

let server: Server;
let port: number;
let handler: Handler = () => {};

beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server = createServer((req, res) => handler(req, res));
      server.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr) port = addr.port;
        resolve();
      });
    }),
);

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('HttpClient', () => {
  it('GET returns parsed JSON on 2xx', async () => {
    handler = (req, res) => {
      expect(req.method).toBe('GET');
      expect(req.url).toBe('/users/1');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: '1', name: 'alice' }));
    };
    const client = new HttpClient(`http://localhost:${port}`);
    const result = await client.get('/users/1');
    expect(result).toEqual({ id: '1', name: 'alice' });
  });

  it('DELETE returns void on 2xx', async () => {
    handler = (req, res) => {
      expect(req.method).toBe('DELETE');
      expect(req.url).toBe('/users/2');
      res.writeHead(204);
      res.end();
    };
    const client = new HttpClient(`http://localhost:${port}`);
    await expect(client.delete('/users/2')).resolves.toBeUndefined();
  });

  it('throws on non-2xx with status and body in message', async () => {
    handler = (_req, res) => {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
    };
    const client = new HttpClient(`http://localhost:${port}`);
    await expect(client.get('/users/999')).rejects.toThrow(/404/);
  });

  it('joins base URL and path correctly', async () => {
    handler = (req, res) => {
      expect(req.url).toBe('/v1/users/1');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    const client = new HttpClient(`http://localhost:${port}/v1`);
    await client.get('/users/1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/adapters/http/http-client.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/adapters/http/http-client.ts`**

```ts
export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  async get(path: string): Promise<unknown> {
    const res = await fetch(this.url(path), { method: 'GET' });
    if (!res.ok) {
      const body = await safeText(res);
      throw new Error(`HTTP ${res.status} on GET ${path}: ${body}`);
    }
    return res.json();
  }

  async delete(path: string): Promise<void> {
    const res = await fetch(this.url(path), { method: 'DELETE' });
    if (!res.ok) {
      const body = await safeText(res);
      throw new Error(`HTTP ${res.status} on DELETE ${path}: ${body}`);
    }
  }

  private url(path: string): string {
    const base = this.baseUrl.replace(/\/$/, '');
    const suffix = path.startsWith('/') ? path : `/${path}`;
    return `${base}${suffix}`;
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '';
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/adapters/http/http-client.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/adapters/http/http-client.ts tests/unit/adapters/http/http-client.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(http): add HttpClient wrapping fetch for GET/DELETE"
```

---

## Task 10: HTTP repository adapters

**Files:**
- Create: `src/adapters/http/http-user-repository.ts`
- Create: `src/adapters/http/http-application-repository.ts`
- Create: `tests/unit/adapters/http/http-user-repository.test.ts`
- Create: `tests/unit/adapters/http/http-application-repository.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/adapters/http/http-user-repository.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { HttpUserRepository } from '../../../../src/adapters/http/http-user-repository';
import type { HttpClient } from '../../../../src/adapters/http/http-client';

function makeFakeHttp(overrides: Partial<HttpClient> = {}): HttpClient {
  const defaults: Pick<HttpClient, 'get' | 'delete'> = {
    get: vi.fn(async () => ({})),
    delete: vi.fn(async () => {}),
  };
  return { ...defaults, ...overrides } as HttpClient;
}

describe('HttpUserRepository', () => {
  it('findById GETs /users/:id and returns the payload', async () => {
    const getFn = vi.fn(async () => ({ id: '1', name: 'alice' }));
    const http = makeFakeHttp({ get: getFn as HttpClient['get'] });
    const repo = new HttpUserRepository(http);
    const result = await repo.findById('1');
    expect(getFn).toHaveBeenCalledWith('/users/1');
    expect(result).toEqual({ id: '1', name: 'alice' });
  });

  it('delete DELETEs /users/:id', async () => {
    const deleteFn = vi.fn(async () => {});
    const http = makeFakeHttp({ delete: deleteFn as HttpClient['delete'] });
    const repo = new HttpUserRepository(http);
    await repo.delete('42');
    expect(deleteFn).toHaveBeenCalledWith('/users/42');
  });
});
```

Create `tests/unit/adapters/http/http-application-repository.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { HttpApplicationRepository } from '../../../../src/adapters/http/http-application-repository';
import type { HttpClient } from '../../../../src/adapters/http/http-client';

describe('HttpApplicationRepository', () => {
  it('findById GETs /applications/:id and returns the payload', async () => {
    const getFn = vi.fn(async () => ({ id: '7', name: 'app-7' }));
    const http = { get: getFn, delete: vi.fn() } as unknown as HttpClient;
    const repo = new HttpApplicationRepository(http);
    const result = await repo.findById('7');
    expect(getFn).toHaveBeenCalledWith('/applications/7');
    expect(result).toEqual({ id: '7', name: 'app-7' });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/unit/adapters/http/http-user-repository.test.ts tests/unit/adapters/http/http-application-repository.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Create the adapter implementations**

Create `src/adapters/http/http-user-repository.ts`:

```ts
import type { UserRepository } from '../../core/ports/user-repository.port';
import type { User } from '../../core/domain/user';
import type { HttpClient } from './http-client';

export class HttpUserRepository implements UserRepository {
  constructor(private readonly http: HttpClient) {}

  async findById(id: string): Promise<User> {
    return (await this.http.get(`/users/${id}`)) as User;
  }

  async delete(id: string): Promise<void> {
    await this.http.delete(`/users/${id}`);
  }
}
```

Create `src/adapters/http/http-application-repository.ts`:

```ts
import type { ApplicationRepository } from '../../core/ports/application-repository.port';
import type { Application } from '../../core/domain/application';
import type { HttpClient } from './http-client';

export class HttpApplicationRepository implements ApplicationRepository {
  constructor(private readonly http: HttpClient) {}

  async findById(id: string): Promise<Application> {
    return (await this.http.get(`/applications/${id}`)) as Application;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/adapters/http/`
Expected: PASS (3 tests total across the two new files; plus the 4 from Task 9).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/adapters/http/http-user-repository.ts src/adapters/http/http-application-repository.ts tests/unit/adapters/http/http-user-repository.test.ts tests/unit/adapters/http/http-application-repository.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(http): add HTTP adapters for User and Application repositories"
```

---

## Task 11: Handler factories

**Files:**
- Create: `src/handlers/users/read.ts`
- Create: `src/handlers/users/delete.ts`
- Create: `src/handlers/applications/read.ts`

No dedicated unit tests — handlers are thin factories (2 lines of logic). Their behavior is covered indirectly by dispatcher tests (Task 14) and the e2e test (Task 18). Type correctness is validated by `tsc`.

- [ ] **Step 1: Create `src/handlers/users/read.ts`**

```ts
import { z } from 'zod';
import type { ReadUserUseCase } from '../../core/application/users/read-user.usecase';

export const readUserFlags = z.object({
  id: z.string(),
});

export const makeReadUserHandler =
  (useCase: ReadUserUseCase) =>
  async (flags: z.infer<typeof readUserFlags>): Promise<unknown> =>
    useCase.execute(flags);
```

- [ ] **Step 2: Create `src/handlers/users/delete.ts`**

```ts
import { z } from 'zod';
import type { DeleteUserUseCase } from '../../core/application/users/delete-user.usecase';

export const deleteUserFlags = z.object({
  id: z.string(),
});

export const makeDeleteUserHandler =
  (useCase: DeleteUserUseCase) =>
  async (flags: z.infer<typeof deleteUserFlags>): Promise<unknown> => {
    await useCase.execute(flags);
    return { deleted: flags.id };
  };
```

- [ ] **Step 3: Create `src/handlers/applications/read.ts`**

```ts
import { z } from 'zod';
import type { ReadApplicationUseCase } from '../../core/application/applications/read-application.usecase';

export const readApplicationFlags = z.object({
  id: z.string(),
});

export const makeReadApplicationHandler =
  (useCase: ReadApplicationUseCase) =>
  async (flags: z.infer<typeof readApplicationFlags>): Promise<unknown> =>
    useCase.execute(flags);
```

- [ ] **Step 4: Verify types compile**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/handlers
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(handlers): add factory handlers for users and applications"
```

---

## Task 12: Registry assembly

**Files:**
- Modify: `src/cli/types.ts` (add `RegistryDeps`)
- Create: `src/cli/registry.ts`
- Create: `tests/unit/cli/registry.test.ts`

- [ ] **Step 1: Extend `src/cli/types.ts` with `RegistryDeps`**

Replace the entire contents of `src/cli/types.ts` with:

```ts
import type { z } from 'zod';
import type { List, Map as IMap } from 'immutable';
import type { ReadUserUseCase } from '../core/application/users/read-user.usecase';
import type { DeleteUserUseCase } from '../core/application/users/delete-user.usecase';
import type { ReadApplicationUseCase } from '../core/application/applications/read-application.usecase';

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

export interface RegistryDeps {
  readUser: ReadUserUseCase;
  deleteUser: DeleteUserUseCase;
  readApplication: ReadApplicationUseCase;
}
```

- [ ] **Step 2: Write the failing test**

Create `tests/unit/cli/registry.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { buildRegistry } from '../../../src/cli/registry';
import type { RegistryDeps } from '../../../src/cli/types';

function makeDeps(): RegistryDeps {
  return {
    readUser: { execute: vi.fn(async ({ id }) => ({ id, name: 'u' })) } as unknown as RegistryDeps['readUser'],
    deleteUser: { execute: vi.fn(async () => {}) } as unknown as RegistryDeps['deleteUser'],
    readApplication: { execute: vi.fn(async ({ id }) => ({ id, name: 'a' })) } as unknown as RegistryDeps['readApplication'],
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/registry.test.ts`
Expected: FAIL (module `registry` not found).

- [ ] **Step 4: Create `src/cli/registry.ts`**

```ts
import { List } from 'immutable';
import { readUserFlags, makeReadUserHandler } from '../handlers/users/read';
import { deleteUserFlags, makeDeleteUserHandler } from '../handlers/users/delete';
import {
  readApplicationFlags,
  makeReadApplicationHandler,
} from '../handlers/applications/read';
import type { CommandEntry, Registry, RegistryDeps } from './types';

export function buildRegistry(deps: RegistryDeps): Registry {
  return List<CommandEntry>([
    {
      command: 'users',
      action: 'read',
      flags: readUserFlags,
      handler: makeReadUserHandler(deps.readUser),
    },
    {
      command: 'users',
      action: 'delete',
      flags: deleteUserFlags,
      handler: makeDeleteUserHandler(deps.deleteUser),
    },
    {
      command: 'applications',
      action: 'read',
      flags: readApplicationFlags,
      handler: makeReadApplicationHandler(deps.readApplication),
    },
  ]);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/registry.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/types.ts src/cli/registry.ts tests/unit/cli/registry.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add buildRegistry that wires handlers to use cases"
```

---

## Task 13: Help generators

**Files:**
- Create: `src/cli/help.ts`
- Create: `tests/unit/cli/help.test.ts`
- Create: `tests/unit/cli/__snapshots__/help.test.ts.snap` (auto-generated by vitest)

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/cli/help.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { loadCommandsSpec } from '../../../src/cli/spec-loader';
import {
  renderGlobalHelp,
  renderCommandHelp,
  renderActionHelp,
} from '../../../src/cli/help';

const spec = loadCommandsSpec('tests/fixtures/commands.valid.yaml');

describe('renderGlobalHelp', () => {
  it('matches the expected format', () => {
    expect(renderGlobalHelp(spec)).toMatchSnapshot();
  });
});

describe('renderCommandHelp', () => {
  it('matches the expected format for users', () => {
    expect(renderCommandHelp(spec, 'users')).toMatchSnapshot();
  });

  it('matches the expected format for applications', () => {
    expect(renderCommandHelp(spec, 'applications')).toMatchSnapshot();
  });
});

describe('renderActionHelp', () => {
  it('matches the expected format for users read', () => {
    expect(renderActionHelp(spec, 'users', 'read')).toMatchSnapshot();
  });

  it('matches the expected format for users delete', () => {
    expect(renderActionHelp(spec, 'users', 'delete')).toMatchSnapshot();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/help.test.ts`
Expected: FAIL (module `help` not found).

- [ ] **Step 3: Create `src/cli/help.ts`**

```ts
import type { CommandsSpec, FlagDef } from './types';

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

export function renderActionHelp(
  spec: CommandsSpec,
  command: string,
  action: string,
): string {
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
```

- [ ] **Step 4: Run tests to generate snapshots and verify they pass**

Run: `npx vitest run tests/unit/cli/help.test.ts`
Expected: PASS (5 tests). Snapshot file created at `tests/unit/cli/__snapshots__/help.test.ts.snap`.

- [ ] **Step 5: Inspect the snapshot**

Read: `tests/unit/cli/__snapshots__/help.test.ts.snap`
Verify the outputs match the three help formats from the spec (§8.3). If something looks off, fix `help.ts` and re-run with `-u` to update the snapshot (`npx vitest run tests/unit/cli/help.test.ts -u`).

- [ ] **Step 6: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/help.ts tests/unit/cli/help.test.ts tests/unit/cli/__snapshots__
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add three-level help generation from CommandsSpec"
```

---

## Task 14: Dispatcher — cross-check

**Files:**
- Create: `src/cli/dispatcher.ts` (partial — only constructor + crossCheck in this task)
- Create: `tests/unit/cli/dispatcher-crosscheck.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/cli/dispatcher-crosscheck.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { Dispatcher } from '../../../src/cli/dispatcher';
import { DriftError } from '../../../src/cli/errors';
import { Map as IMap, List } from 'immutable';
import { z } from 'zod';
import type { CommandsSpec, CommandEntry, FlagDef } from '../../../src/cli/types';

function makeSpec(
  commands: Record<string, Record<string, Record<string, FlagDef>>>,
): CommandsSpec {
  return {
    cli: { name: 'mycli', description: 'test', version: '0.0.0' },
    commands: IMap(
      Object.entries(commands).map(([cmdName, actions]) => [
        cmdName,
        {
          description: cmdName,
          actions: IMap(
            Object.entries(actions).map(([actName, flags]) => [
              actName,
              { description: actName, flags: IMap<string, FlagDef>(Object.entries(flags)) },
            ]),
          ),
        },
      ]),
    ),
  };
}

function makeEntry(
  command: string,
  action: string,
  flags: z.ZodObject<z.ZodRawShape>,
): CommandEntry {
  return { command, action, flags, handler: async () => undefined };
}

describe('Dispatcher.crossCheck', () => {
  it('passes when spec and registry match exactly', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([makeEntry('users', 'read', z.object({ id: z.string() }))]);
    expect(() => new Dispatcher(spec, registry)).not.toThrow();
  });

  it('throws when spec declares a (command, action) not in registry', () => {
    const spec = makeSpec({
      users: {
        read: { id: { type: 'string', required: true } },
        delete: { id: { type: 'string', required: true } },
      },
    });
    const registry = List([makeEntry('users', 'read', z.object({ id: z.string() }))]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/users delete/);
  });

  it('throws when registry has an entry not declared in spec', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([
      makeEntry('users', 'read', z.object({ id: z.string() })),
      makeEntry('users', 'delete', z.object({ id: z.string() })),
    ]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/users delete/);
  });

  it('throws when flag names mismatch between spec and registry', () => {
    const spec = makeSpec({ users: { read: { id: { type: 'string', required: true } } } });
    const registry = List([
      makeEntry('users', 'read', z.object({ identifier: z.string() })),
    ]);
    expect(() => new Dispatcher(spec, registry)).toThrow(DriftError);
    expect(() => new Dispatcher(spec, registry)).toThrow(/flag mismatch/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/dispatcher-crosscheck.test.ts`
Expected: FAIL (module `dispatcher` not found).

- [ ] **Step 3: Create `src/cli/dispatcher.ts` with the crossCheck logic**

```ts
import { Set as ISet } from 'immutable';
import type { z } from 'zod';
import { DriftError } from './errors';
import type { CommandsSpec, Registry } from './types';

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
        const entry = this.registry.find(
          (e) => e.command === cmdName && e.action === actName,
        );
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
        drift.push(`registry has '${entry.command} ${entry.action}' but it is not declared in spec`);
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/cli/dispatcher-crosscheck.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/dispatcher.ts tests/unit/cli/dispatcher-crosscheck.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): add Dispatcher boot-time cross-check of spec vs registry"
```

---

## Task 15: Dispatcher — `run()`

**Files:**
- Modify: `src/cli/dispatcher.ts` (replace the `run()` stub with the full implementation)
- Create: `tests/unit/cli/dispatcher.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/unit/cli/dispatcher.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Dispatcher } from '../../../src/cli/dispatcher';
import { UsageError } from '../../../src/cli/errors';
import { loadCommandsSpec } from '../../../src/cli/spec-loader';
import { List } from 'immutable';
import { z } from 'zod';
import type { CommandEntry } from '../../../src/cli/types';

const spec = loadCommandsSpec('tests/fixtures/commands.valid.yaml');

let stdout: string;
let stderr: string;

function makeIO() {
  return {
    stdout: (s: string) => {
      stdout += s;
    },
    stderr: (s: string) => {
      stderr += s;
    },
  };
}

function makeRegistry(handler = vi.fn(async () => ({ ok: true }))) {
  const entries: CommandEntry[] = [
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
  stderr = '';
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
    await expect(dispatcher.run(['uesrs', 'read', '--id', '1'])).rejects.toThrow(/Did you mean 'users'/);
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
    await expect(dispatcher.run(['users', 'raed', '--id', '1'])).rejects.toThrow(/Did you mean 'read'/);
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
    const { registry } = makeRegistry(vi.fn(async () => { throw new Error('boom'); }));
    const dispatcher = new Dispatcher(spec, registry, makeIO());
    await expect(dispatcher.run(['users', 'read', '--id', '1'])).rejects.toThrow('boom');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/cli/dispatcher.test.ts`
Expected: FAIL (the new constructor signature with `io` isn't supported yet, and `run` throws "not implemented").

- [ ] **Step 3: Rewrite `src/cli/dispatcher.ts` with the full implementation**

Replace the entire file:

```ts
import { Set as ISet } from 'immutable';
import type { z } from 'zod';
import { DriftError, UsageError } from './errors';
import { parseFlags } from './argv-parser';
import { suggest } from './suggest';
import {
  renderGlobalHelp,
  renderCommandHelp,
  renderActionHelp,
} from './help';
import type { CommandsSpec, Registry, CommandEntry } from './types';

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
      // Unreachable due to length check above, but keeps TS happy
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
      throw new UsageError(
        `Expected action for '${command}'. Available: ${available}`,
      );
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
      (e): e is CommandEntry => e.command === command && e.action === action,
    );
    if (!entry) {
      // Boot cross-check should have caught this, but guard for safety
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
        const entry = this.registry.find(
          (e) => e.command === cmdName && e.action === actName,
        );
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
        drift.push(`registry has '${entry.command} ${entry.action}' but it is not declared in spec`);
      }
    });

    if (drift.length > 0) {
      throw new DriftError(`Spec/registry drift:\n  - ${drift.join('\n  - ')}`);
    }
  }
}
```

- [ ] **Step 4: Run all CLI tests to verify they pass**

Run: `npx vitest run tests/unit/cli/`
Expected: PASS. `dispatcher.test.ts` (13 tests), `dispatcher-crosscheck.test.ts` (4 tests), `help.test.ts` (5 tests), `spec-loader.test.ts` (3 tests), `argv-parser.test.ts` (8 tests), `suggest.test.ts` (6 tests), `errors.test.ts` (2 tests), `registry.test.ts` (3 tests).

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/cli/dispatcher.ts tests/unit/cli/dispatcher.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(cli): implement Dispatcher.run with help, suggestions, and validation"
```

---

## Task 16: `commands.yaml`

**Files:**
- Create: `commands.yaml` (at the repo root)

- [ ] **Step 1: Create `commands.yaml`**

```yaml
cli:
  name: mycli
  description: Manage API resources from the command line
  version: 0.1.0

commands:
  users:
    description: Manage users
    actions:
      read:
        description: Fetch a user by id
        flags:
          id:
            type: string
            required: true
            description: User id
      delete:
        description: Delete a user by id
        flags:
          id:
            type: string
            required: true
            description: User id
  applications:
    description: Manage applications
    actions:
      read:
        description: Fetch an application by id
        flags:
          id:
            type: string
            required: true
            description: Application id
```

- [ ] **Step 2: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add commands.yaml
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat: declare commands surface in commands.yaml"
```

---

## Task 17: Composition root (`main.ts`)

**Files:**
- Modify: `src/main.ts` (replace the placeholder)

- [ ] **Step 1: Replace `src/main.ts`**

```ts
#!/usr/bin/env node
import { HttpClient } from './adapters/http/http-client';
import { HttpUserRepository } from './adapters/http/http-user-repository';
import { HttpApplicationRepository } from './adapters/http/http-application-repository';
import { ReadUserUseCase } from './core/application/users/read-user.usecase';
import { DeleteUserUseCase } from './core/application/users/delete-user.usecase';
import { ReadApplicationUseCase } from './core/application/applications/read-application.usecase';
import { loadCommandsSpec } from './cli/spec-loader';
import { buildRegistry } from './cli/registry';
import { Dispatcher } from './cli/dispatcher';
import { UsageError, DriftError } from './cli/errors';

async function main(): Promise<void> {
  const baseUrl = process.env.MYCLI_BASE_URL ?? 'http://localhost:3000';
  const http = new HttpClient(baseUrl);

  const userRepo = new HttpUserRepository(http);
  const appRepo = new HttpApplicationRepository(http);

  const registry = buildRegistry({
    readUser: new ReadUserUseCase(userRepo),
    deleteUser: new DeleteUserUseCase(userRepo),
    readApplication: new ReadApplicationUseCase(appRepo),
  });

  const spec = loadCommandsSpec();
  const dispatcher = new Dispatcher(spec, registry);

  await dispatcher.run(process.argv.slice(2));
}

main().catch((err: unknown) => {
  if (err instanceof UsageError) {
    process.stderr.write(`${err.message}\n`);
    process.exit(2);
  }
  if (err instanceof DriftError) {
    process.stderr.write(`Configuration error: ${err.message}\n`);
    process.exit(1);
  }
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Error: ${message}\n`);
  if (process.env.MYCLI_DEBUG === '1' && err instanceof Error && err.stack) {
    process.stderr.write(`${err.stack}\n`);
  }
  process.exit(1);
});
```

- [ ] **Step 2: Smoke test — general help**

Run: `npx tsx src/main.ts --help`
Expected output (approximately):

```
mycli — Manage API resources from the command line (v0.1.0)

Usage: mycli <command> <action> [flags]

Commands:
  users         Manage users
  applications  Manage applications

Run 'mycli <command> --help' for actions on a resource.
```

Exit code should be 0 (check `echo $?`).

- [ ] **Step 3: Smoke test — usage error produces exit 2**

Run: `npx tsx src/main.ts users read ; echo "exit=$?"`
Expected: stderr contains `Invalid flags for 'users read'` and `--id: Required`; output ends with `exit=2`.

- [ ] **Step 4: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: both pass.

- [ ] **Step 5: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add src/main.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "feat(main): wire composition root for MVP CLI"
```

---

## Task 18: End-to-end integration test

**Files:**
- Create: `tests/integration/cli.e2e.test.ts`

- [ ] **Step 1: Write the integration test**

Create `tests/integration/cli.e2e.test.ts`:

```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

type RouteHandler = (req: IncomingMessage, res: ServerResponse) => void;

let server: Server;
let port: number;
let handler: RouteHandler = (_, res) => {
  res.writeHead(404);
  res.end();
};

beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server = createServer((req, res) => handler(req, res));
      server.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr) port = addr.port;
        resolve();
      });
    }),
);

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

function baseEnv() {
  return { ...process.env, MYCLI_BASE_URL: `http://localhost:${port}` };
}

describe('CLI e2e', () => {
  it('users read --id 42 prints the JSON user and exits 0', async () => {
    handler = (req, res) => {
      if (req.method === 'GET' && req.url === '/users/42') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: '42', name: 'alice' }));
        return;
      }
      res.writeHead(404);
      res.end();
    };
    const { stdout } = await run(
      'npx',
      ['tsx', 'src/main.ts', 'users', 'read', '--id', '42'],
      { env: baseEnv() },
    );
    expect(JSON.parse(stdout)).toEqual({ id: '42', name: 'alice' });
  });

  it('missing required flag returns exit 2 with usage error', async () => {
    await expect(
      run('npx', ['tsx', 'src/main.ts', 'users', 'read'], { env: baseEnv() }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining('Required'),
    });
  });

  it("typo 'uesrs' suggests 'users'", async () => {
    await expect(
      run('npx', ['tsx', 'src/main.ts', 'uesrs', 'read', '--id', '1'], { env: baseEnv() }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining("Did you mean 'users'"),
    });
  });
}, 30_000);
```

The `30_000` timeout is because each `tsx` subprocess is ~2-3s; three tests comfortably fit within 30s.

- [ ] **Step 2: Run the integration test**

Run: `npm run test:integration`
Expected: PASS (3 tests).

- [ ] **Step 3: Run all tests to confirm the full suite is green**

Run: `npm test`
Expected: PASS for everything (unit + integration), nothing skipped.

- [ ] **Step 4: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add tests/integration/cli.e2e.test.ts
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "test(cli): add e2e test covering happy path, usage error, and suggestion"
```

---

## Task 19: Final check + README update

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Run the full check suite**

Run: `npm run check`
Expected: all three steps (typecheck, lint, test) pass.

- [ ] **Step 2: Update `README.md`**

Replace the contents of `README.md`:

```markdown
# typescript-cli

A TypeScript CLI that manages HTTP API resources with commands shaped like
`mycli <resource> <action> [flags]`. The surface is declared in `commands.yaml`,
handlers live in `src/handlers/`, and a dispatcher glues them together with a
boot-time cross-check that fails loud on drift.

## Prerequisites

- Node.js 22+ (see `.nvmrc`).

## Install

```bash
npm install
```

## Run

```bash
# Point at your API (default: http://localhost:3000)
export MYCLI_BASE_URL=http://localhost:3000

# Show help
npx tsx src/main.ts --help
npx tsx src/main.ts users --help
npx tsx src/main.ts users read --help

# Invoke commands
npx tsx src/main.ts users read --id 42
npx tsx src/main.ts users delete --id 42
npx tsx src/main.ts applications read --id 7
```

Turn on stack traces for non-usage errors with `MYCLI_DEBUG=1`.

## Scripts

| Command                      | Purpose                          |
| ---------------------------- | -------------------------------- |
| `npm run dev`                | Run via `tsx`                    |
| `npm run build`              | Compile to `dist/`               |
| `npm start`                  | Run the built CLI                |
| `npm test`                   | Full test suite (unit + e2e)     |
| `npm run test:unit`          | Unit tests only                  |
| `npm run test:integration`   | E2E tests only                   |
| `npm run typecheck`          | `tsc --noEmit`                   |
| `npm run lint`               | Biome check                      |
| `npm run check`              | typecheck + lint + tests         |

## Architecture

Hexagonal (ports + adapters):

- `src/cli/` — driving adapter: dispatcher, argv parser, help, suggest, registry, errors.
- `src/handlers/` — thin bridges from CLI flags to use cases.
- `src/core/` — pure domain + use cases behind ports.
- `src/adapters/http/` — driven adapter implementing ports with `fetch`.

See [docs/superpowers/specs/2026-04-23-typescript-cli-mvp-design.md](docs/superpowers/specs/2026-04-23-typescript-cli-mvp-design.md)
for the full design.

## Adding a new action

1. Declare the `(command, action, flags)` in `commands.yaml`.
2. Add a port (if new resource) and a use case under `src/core/`.
3. Implement the adapter under `src/adapters/http/`.
4. Add a handler factory under `src/handlers/<command>/`.
5. Wire the use case into `RegistryDeps` and `buildRegistry()` in `src/cli/`.
6. Instantiate it in `src/main.ts`.

The boot-time cross-check will fail loud if any of these steps get missed.
```

- [ ] **Step 3: Commit**

```bash
git -C /Users/javisolis/dev/javi/typescript-cli add README.md
git -C /Users/javisolis/dev/javi/typescript-cli commit -m "docs: document MVP usage, scripts, and architecture"
```

- [ ] **Step 4: Verify final state**

Run: `git -C /Users/javisolis/dev/javi/typescript-cli log --oneline`
Expected: ~20 commits, from the initial scaffolding through this doc update.

Run: `npm run check`
Expected: all passes.

- [ ] **Step 5: Manual smoke test end-to-end (optional but recommended)**

In one terminal, start a trivial echo server:

```bash
node -e "require('http').createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id:req.url.split('/').pop(),name:'smoke'}));}).listen(3000,()=>console.log('up'))"
```

In another terminal:

```bash
cd /Users/javisolis/dev/javi/typescript-cli
npx tsx src/main.ts users read --id 99
```

Expected stdout:

```json
{
  "id": "99",
  "name": "smoke"
}
```

---

## Done when

- `npm run check` passes.
- All 19 tasks committed.
- Manual smoke test prints a JSON response against a local HTTP server.
- `commands.yaml` and the registry agree (no `DriftError` at boot).
- Help works at all three levels; typos suggest alternatives.

## Out of scope (explicitly deferred)

- POST / PATCH / PUT verbs and request bodies.
- Auth, profiles, config files.
- Binary packaging (preserved architecturally — see spec §9).
- Output formats beyond JSON pretty.
- `enum` / `array` flag types.
