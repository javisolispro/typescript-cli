import type { Application } from '../domain/application.js';

export interface ApplicationRepository {
  findById(id: string): Promise<Application>;
}
