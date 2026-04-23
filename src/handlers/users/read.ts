import { z } from 'zod';
import type { ReadUserUseCase } from '../../core/application/users/read-user.usecase.js';

export const readUserFlags = z.object({
  id: z.string(),
});

export const makeReadUserHandler =
  (useCase: ReadUserUseCase) =>
  async (flags: z.infer<typeof readUserFlags>): Promise<unknown> =>
    useCase.execute(flags);
