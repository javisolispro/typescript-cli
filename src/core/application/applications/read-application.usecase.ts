import type { Application } from '../../domain/application.js';
import type { ApplicationRepository } from '../../ports/application-repository.port.js';

export class ReadApplicationUseCase {
  constructor(private readonly apps: ApplicationRepository) {}

  async execute({ id }: { id: string }): Promise<Application> {
    return this.apps.findById(id);
  }
}
