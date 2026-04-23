export class UsageError extends Error {
  readonly kind = 'usage' as const;
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export class DriftError extends Error {
  readonly kind = 'drift' as const;
  constructor(message: string) {
    super(message);
    this.name = 'DriftError';
  }
}
