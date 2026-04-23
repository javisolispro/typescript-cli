import { z } from 'zod';
import type { ReadApplicationUseCase } from '../../core/application/applications/read-application.usecase.js';

export const readApplicationFlags = z.object({
  id: z.string(),
});

export const makeReadApplicationHandler =
  (useCase: ReadApplicationUseCase) =>
  async (flags: z.infer<typeof readApplicationFlags>): Promise<unknown> =>
    useCase.execute(flags);
