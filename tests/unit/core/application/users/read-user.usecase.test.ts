import { describe, expect, it } from 'vitest';
import { ReadUserUseCase } from '../../../../../src/core/application/users/read-user.usecase';
import type { User } from '../../../../../src/core/domain/user';
import type { UserRepository } from '../../../../../src/core/ports/user-repository.port';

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
