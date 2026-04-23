import { describe, expect, it, vi } from 'vitest';
import type { HttpClient } from '../../../../src/adapters/http/http-client';
import { HttpUserRepository } from '../../../../src/adapters/http/http-user-repository';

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
