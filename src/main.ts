#!/usr/bin/env node
import { HttpApplicationRepository } from './adapters/http/http-application-repository.js';
import { HttpClient } from './adapters/http/http-client.js';
import { HttpUserRepository } from './adapters/http/http-user-repository.js';
import { Dispatcher } from './cli/dispatcher.js';
import { DriftError, UsageError } from './cli/errors.js';
import { buildRegistry } from './cli/registry.js';
import { loadCommandsSpec } from './cli/spec-loader.js';
import { ReadApplicationUseCase } from './core/application/applications/read-application.usecase.js';
import { DeleteUserUseCase } from './core/application/users/delete-user.usecase.js';
import { ReadUserUseCase } from './core/application/users/read-user.usecase.js';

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
