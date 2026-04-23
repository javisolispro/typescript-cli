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
