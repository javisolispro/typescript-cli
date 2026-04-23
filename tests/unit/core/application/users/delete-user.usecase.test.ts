import { describe, expect, it, vi } from 'vitest';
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
