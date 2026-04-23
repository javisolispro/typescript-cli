import { describe, expect, it, vi } from 'vitest';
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
