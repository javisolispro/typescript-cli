import type { User } from '../../domain/user.js';
import type { UserRepository } from '../../ports/user-repository.port.js';

export class ReadUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ id }: { id: string }): Promise<User> {
    return this.users.findById(id);
  }
}
