import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpClient } from '../../../../src/adapters/http/http-client.js';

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
