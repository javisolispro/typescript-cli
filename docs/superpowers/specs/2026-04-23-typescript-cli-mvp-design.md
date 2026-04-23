# typescript-cli MVP — Design

**Date:** 2026-04-23
**Status:** Design approved, pending implementation plan
**Owner:** Javi

## 1. Goal

Build a local, TypeScript-based CLI that manages resources of an HTTP API, with commands
shaped like `mycli <resource> <action> [flags]` (e.g., `mycli users read --id 123`).

The CLI is defined by two artifacts that are kept in sync by a boot-time cross-check:

- **`commands.yaml`** — descriptive: the surface (commands, actions, flags) that users see
  in `--help`, declared once in a human-readable file.
- **TypeScript registry** — executable: flags typed with `zod`, bound to handler functions.

A **Dispatcher** parses `process.argv`, looks up the right entry in the registry, validates
flags, and invokes the handler.

MVP verb coverage: `GET` + `DELETE` (no request bodies). Verb-to-action naming is a
convention for the author of `commands.yaml` (`GET → read`, `DELETE → delete`), not runtime
translation.

## 2. Non-goals (for the MVP)

- Parsing OpenAPI/Swagger at runtime. We author the YAML by hand.
- `POST` / `PATCH` / `PUT` support. Added later once GET+DELETE is solid.
- Authentication headers, profiles, multiple environments.
- Distribution as a binary. Kept viable architecturally (see §9) but not produced.
- Output formats beyond JSON pretty-print. No `--output table` yet.
- Configuration file (`.mycli.json`). Base URL comes from `MYCLI_BASE_URL` env var.

## 3. Architecture

```
┌─────────────────────────────────────────┐
│ argv: mycli users read --id 123         │
└──────────────┬──────────────────────────┘
               │
       ┌───────▼────────┐
       │   CLI entry    │  src/main.ts (composition root)
       └───────┬────────┘
               │
       ┌───────▼────────┐        ┌──────────────────────┐
       │   Dispatcher   │◄──────►│  Registry (TS)       │
       │                │        │  flags (zod) + fn    │
       │ - parse argv   │        └──────────────────────┘
       │ - lookup       │
       │ - validate     │        ┌──────────────────────┐
       │ - invoke       │◄──────►│  Commands YAML       │
       └───────┬────────┘        │  help metadata       │
               │                 └──────────────────────┘
       ┌───────▼────────┐
       │    Handler     │  thin driving adapter → use case
       └───────┬────────┘
               │
       ┌───────▼────────┐
       │   Use Case     │  core/application (pure)
       └───────┬────────┘
               │
       ┌───────▼────────┐
       │   Port         │  core/ports (interface)
       └───────┬────────┘
               │
       ┌───────▼────────┐
       │   Adapter      │  adapters/http (fetch-based impl)
       └────────────────┘
```

Hexagonal layering, equivalent to the sibling `typescript-hexagonal-template` but with the
CLI replacing HTTP as the driving adapter.

## 4. Stack

- **Node.js 22** (native `fetch`, `--env-file`), **TypeScript strict**.
- **`zod`** — flag validation + type inference (`z.infer<typeof schema>`).
- **`yaml`** — parse `commands.yaml`.
- **`immutable`** — scoped to structural collections (registry, spec tree). See §6.
- **`vitest`** — unit + integration tests.
- **`biome`** — lint + format.
- **`tsx`** — dev runner.
- **No CLI framework** (no commander / yargs / oclif). Hand-rolled argv parser (~40 LoC)
  for MVP scope.

## 5. Layout

```
typescript-cli/
├── commands.yaml                  # descriptive surface
├── package.json
├── tsconfig.json
├── biome.json
├── vitest.config.ts
├── src/
│   ├── main.ts                    # composition root
│   ├── cli/                       # driving adapter (inbound)
│   │   ├── spec-loader.ts         # loadCommandsSpec()
│   │   ├── dispatcher.ts
│   │   ├── argv-parser.ts
│   │   ├── help.ts
│   │   ├── suggest.ts             # Levenshtein "did you mean"
│   │   ├── registry.ts            # buildRegistry(deps)
│   │   ├── errors.ts              # UsageError, DriftError
│   │   └── types.ts
│   ├── handlers/                  # thin CLI → use case bridges (factories)
│   │   ├── users/
│   │   │   ├── read.ts
│   │   │   └── delete.ts
│   │   └── applications/
│   │       └── read.ts
│   ├── core/                      # pure domain + application
│   │   ├── domain/
│   │   │   ├── user.ts
│   │   │   ├── application.ts
│   │   │   └── errors.ts
│   │   ├── application/
│   │   │   ├── users/
│   │   │   │   ├── read-user.usecase.ts
│   │   │   │   └── delete-user.usecase.ts
│   │   │   └── applications/
│   │   │       └── read-application.usecase.ts
│   │   └── ports/
│   │       ├── user-repository.port.ts
│   │       └── application-repository.port.ts
│   └── adapters/
│       └── http/
│           ├── http-client.ts
│           ├── http-user-repository.ts
│           └── http-application-repository.ts
└── tests/
    ├── unit/
    └── integration/
```

## 6. Data shapes

### 6.1 `commands.yaml`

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

Supported flag types in the MVP: `string`, `number`, `boolean`. (`enum`/`array` later.)

### 6.2 Parsed spec (TS types)

```ts
// src/cli/types.ts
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

export interface RegistryDeps {
  readUser: ReadUserUseCase;
  deleteUser: DeleteUserUseCase;
  readApplication: ReadApplicationUseCase;
}
```

`RegistryDeps` grows as new `(command, action)` pairs are added. The composition root
(`main.ts`) is the only place that instantiates concrete use cases and fills this bag.

### 6.3 Registry (executable)

`src/cli/registry.ts` exports a `buildRegistry(deps)` factory. Composition root passes
instantiated use cases as `deps`; the registry binds them to flag schemas:

```ts
import { List } from 'immutable';
import { readUserFlags, makeReadUserHandler } from '../handlers/users/read';
import { deleteUserFlags, makeDeleteUserHandler } from '../handlers/users/delete';
import { readApplicationFlags, makeReadApplicationHandler } from '../handlers/applications/read';
import type { Registry, RegistryDeps, CommandEntry } from './types';

export function buildRegistry(deps: RegistryDeps): Registry {
  return List<CommandEntry>([
    { command: 'users',        action: 'read',   flags: readUserFlags,        handler: makeReadUserHandler(deps.readUser) },
    { command: 'users',        action: 'delete', flags: deleteUserFlags,      handler: makeDeleteUserHandler(deps.deleteUser) },
    { command: 'applications', action: 'read',   flags: readApplicationFlags, handler: makeReadApplicationHandler(deps.readApplication) },
  ]);
}
```

### 6.4 Handler factories

Each handler file exports a `zod` schema and a `make*Handler(useCase)` factory:

```ts
// src/handlers/users/read.ts
import { z } from 'zod';
import type { ReadUserUseCase } from '../../core/application/users/read-user.usecase';

export const readUserFlags = z.object({ id: z.string() });

export const makeReadUserHandler =
  (useCase: ReadUserUseCase) =>
  async (flags: z.infer<typeof readUserFlags>) =>
    useCase.execute(flags);
```

### 6.5 Immutable scope

`immutable` is used only for structural collections iterated/queried by the dispatcher:

| Collection | Type |
|---|---|
| `Registry` | `List<CommandEntry>` |
| `CommandsSpec.commands` | `Map<string, ResourceDef>` |
| `ResourceDef.actions` | `Map<string, ActionDef>` |
| `ActionDef.flags` | `Map<string, FlagDef>` |

Parsed argv flags (consumed by zod) and handler return values stay as plain JS — no
`immutable` wrapping at leaves.

## 7. Dispatcher flow

### 7.1 Boot

Once, before `run()`:

1. `loadCommandsSpec()` → `CommandsSpec`.
2. `buildRegistry(deps)` → `Registry`.
3. `new Dispatcher(spec, registry)` runs `crossCheck()`:
   - Each `(command, action)` in spec exists in registry (and vice versa).
   - Flag names in spec action match keys in the zod schema.
   - On any drift, throw `DriftError` with a list of mismatches. CLI does not start.

### 7.2 Run

`dispatcher.run(argv: readonly string[])`:

1. **Early exits (no command intent):**
   - `argv.length === 0` or `argv[0] === '--help'` → print general help, exit 0.
   - `argv[0] === '--version'` → print version, exit 0.
2. **Command resolution:** `command = argv[0]`.
   - Unknown command → `UsageError` with "Did you mean '<suggestion>'?" (exit 2).
   - `argv[1] === '--help'` → print command-level help, exit 0.
3. **Action resolution:** `action = argv[1]`.
   - Missing (`argv.length === 1`) → `UsageError: "Expected action for '<cmd>'"` + list of
     available actions (exit 2).
   - Unknown action → `UsageError` with suggestion (exit 2).
   - `argv[2] === '--help'` → print action-level help, exit 0.
4. **Flag parsing:** `parseFlags(argv.slice(2))` → `Record<string, string | boolean>`.
5. **Validation:** `entry.flags.safeParse(parsed)`. Failure → `UsageError` with
   per-field issues + "Try '<cli> <cmd> <act> --help'" (exit 2).
6. **Invocation:** `await entry.handler(validated)` → print JSON pretty to stdout (exit 0).
   Thrown errors propagate to the `main().catch` handler (exit 1).

### 7.3 Dispatcher signature

```ts
export class Dispatcher {
  constructor(
    private readonly spec: CommandsSpec,
    private readonly registry: Registry,
  ) {
    this.crossCheck(); // throws DriftError on drift
  }

  async run(argv: readonly string[]): Promise<void> { /* 1..5 */ }

  private crossCheck(): void { /* throws DriftError */ }
}
```

### 7.4 Argv parser

Hand-rolled, ~40 lines:

- `--key value` → `{ key: value }`
- `--key=value` → `{ key: value }`
- `--flag` (no value, next token starts with `--` or end of args) → `{ flag: true }`
- Anything not starting with `--` → `UsageError: Unexpected argument`.

Numeric/boolean coercion is done by zod via `z.coerce.number()` / `z.coerce.boolean()` in
the flag schemas. The parser stays type-agnostic.

## 8. Errors and help

### 8.1 Exit codes

- `0` — success.
- `2` — `UsageError` (user fault: bad command, missing/invalid flag, typo).
- `1` — anything else (DriftError at boot, HandlerError, unexpected throw).

### 8.2 Error classes

```ts
// src/cli/errors.ts
export class UsageError extends Error {
  readonly kind = 'usage' as const;
}
export class DriftError extends Error {
  readonly kind = 'drift' as const;
}
```

Top-level catch in `main.ts` maps instance → exit code + stderr message. If
`MYCLI_DEBUG=1` is set, print stack traces for non-usage errors.

### 8.3 `--help`

Three levels, all generated from `CommandsSpec` (single source of truth):

- `mycli` or `mycli --help` → list of commands.
- `mycli <cmd> --help` → list of actions for the command.
- `mycli <cmd> <act> --help` → action description + flag list (name, type, required, desc).

Pure functions in `src/cli/help.ts`, each taking the relevant spec slice, returning a string.

### 8.4 "Did you mean?"

Helper in `src/cli/suggest.ts` using Levenshtein distance with a threshold of 3. Applied to
unknown commands (candidates = top-level command names), unknown actions (candidates =
actions under the command), unknown flags (candidates = flags of the action).

## 9. Binary-compilation viability

Not producing a binary in the MVP, but the design preserves viability:

1. **Only static imports.** Registry imports handlers by name; no dynamic paths.
2. **YAML loading isolated** behind `loadCommandsSpec()` so a future build step can inline
   the YAML as a string literal without touching the rest of the code.
3. **No `__dirname` / `process.cwd()`** assumptions for locating bundled assets.
4. **Pure-JS stack** — no native bindings.
5. **`#!/usr/bin/env node`** shebang in `src/main.ts` + `"bin"` entry in `package.json`
   for `npm link` usage in parallel with future binary packaging.

When a binary is needed, the recommended path is `bun build --compile` (cross-compiles
to macOS/Linux/Windows from any host). Node SEA (`--experimental-sea-config`) is the
fallback with more manual setup. Either works without reshaping the architecture.

## 10. Testing strategy

Test pyramid aligned with `typescript-hexagonal-template`:

```
┌────────────────────────┐
│  1 × e2e (subprocess)  │   bootstrap + composition root
├────────────────────────┤
│      Integration       │   dispatcher + in-memory repos
├────────────────────────┤
│         Unit           │   parser, crosscheck, help, suggest, use cases
└────────────────────────┘
```

### 10.1 Unit tests

| File | Coverage |
|---|---|
| `tests/unit/cli/argv-parser.test.ts` | `--k v`, `--k=v`, `--flag`, unexpected positional |
| `tests/unit/cli/dispatcher.test.ts` | argv → correct handler; zod failures → `UsageError`; unknown command/action |
| `tests/unit/cli/dispatcher-crosscheck.test.ts` | drift: spec missing in registry / registry missing in spec / flag name mismatch / happy path |
| `tests/unit/cli/help.test.ts` | three levels; snapshot tests |
| `tests/unit/cli/suggest.test.ts` | typo → suggestion; distance > threshold → undefined |
| `tests/unit/cli/spec-loader.test.ts` | YAML fixture → immutable structure |
| `tests/unit/core/application/users/read-user.usecase.test.ts` | in-memory `UserRepository` fake |
| `tests/unit/core/application/users/delete-user.usecase.test.ts` | idem |
| `tests/unit/adapters/http/http-user-repository.test.ts` | mock `HttpClient`: correct URL + method |

**Mocking policy:** manual injection of fakes over `vi.mock`. Use cases and adapters
receive ports/clients in the constructor; tests pass fakes directly.

### 10.2 Integration / e2e

One file, `tests/integration/cli.e2e.test.ts`, spawns the CLI as a subprocess
(`execFile('npx', ['tsx', 'src/main.ts', ...])`) against a `node:http` server booted in
`beforeAll`. Covers:

- Happy path: `users read --id 42` → stdout JSON, exit 0.
- Usage error: `users read` → stderr "Required", exit 2.
- Did-you-mean: `uesrs read --id 42` → stderr "Did you mean 'users'?", exit 2.

### 10.3 Not tested

- `src/main.ts` composition root — covered by the e2e.
- `HttpClient` against real networks — covered by the e2e.

### 10.4 `package.json` scripts

Mirrors the hexagonal template:

```json
{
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
  }
}
```

## 11. Configuration

For the MVP:

- **Spec path:** `./commands.yaml` (hard-coded default; flag/env override deferred).
- **Base URL:** `process.env.MYCLI_BASE_URL`, default `http://localhost:3000`.
- **Debug:** `MYCLI_DEBUG=1` prints stack traces for non-usage errors.

No `.mycli.json` config file, no profiles. Adding them later is additive.

## 12. Open questions / deferred decisions

- Verb coverage beyond GET+DELETE (POST/PATCH/PUT + request bodies).
- Output formats beyond JSON pretty (`--output table|json|yaml`).
- Authentication (bearer tokens, API keys).
- Binary packaging pipeline (Bun compile vs Node SEA).
- Support for `enum` / `array` flag types.
- Per-action usage `examples:` in the YAML.

These are all additive; none force redesign of the current shape.
