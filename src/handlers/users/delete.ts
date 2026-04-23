import { z } from 'zod';
import type { DeleteUserUseCase } from '../../core/application/users/delete-user.usecase.js';

export const deleteUserFlags = z.object({
  id: z.string(),
});

export const makeDeleteUserHandler =
  (useCase: DeleteUserUseCase) =>
  async (flags: z.infer<typeof deleteUserFlags>): Promise<unknown> => {
    await useCase.execute(flags);
    return { deleted: flags.id };
  };
