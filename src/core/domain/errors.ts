export class ResourceNotFoundError extends Error {
  readonly kind = 'not-found' as const;
  constructor(
    public readonly resource: string,
    public readonly id: string,
  ) {
    super(`${resource} with id '${id}' not found`);
    this.name = 'ResourceNotFoundError';
  }
}
