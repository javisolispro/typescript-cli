import { execFile } from 'node:child_process';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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
    const { stdout } = await run('npx', ['tsx', 'src/main.ts', 'users', 'read', '--id', '42'], {
      env: baseEnv(),
    });
    expect(JSON.parse(stdout)).toEqual({ id: '42', name: 'alice' });
  });

  it('missing required flag returns exit 2 with usage error', async () => {
    await expect(
      run('npx', ['tsx', 'src/main.ts', 'users', 'read'], { env: baseEnv() }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining('--id:'),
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
