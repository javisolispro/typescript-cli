import type { Application } from '../../core/domain/application.js';
import type { ApplicationRepository } from '../../core/ports/application-repository.port.js';
import type { HttpClient } from './http-client.js';

export class HttpApplicationRepository implements ApplicationRepository {
  constructor(private readonly http: HttpClient) {}

  async findById(id: string): Promise<Application> {
    return (await this.http.get(`/applications/${id}`)) as Application;
  }
}
