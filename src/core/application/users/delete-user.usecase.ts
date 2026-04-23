import type { UserRepository } from '../../ports/user-repository.port.js';

export class DeleteUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ id }: { id: string }): Promise<void> {
    await this.users.delete(id);
  }
}
