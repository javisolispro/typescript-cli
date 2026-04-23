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
