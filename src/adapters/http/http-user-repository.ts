import type { User } from '../../core/domain/user.js';
import type { UserRepository } from '../../core/ports/user-repository.port.js';
import type { HttpClient } from './http-client.js';

export class HttpUserRepository implements UserRepository {
  constructor(private readonly http: HttpClient) {}

  async findById(id: string): Promise<User> {
    return (await this.http.get(`/users/${id}`)) as User;
  }

  async delete(id: string): Promise<void> {
    await this.http.delete(`/users/${id}`);
  }
}
