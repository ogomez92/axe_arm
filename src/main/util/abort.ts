export class AbortError extends Error {
  constructor() {
    super('aborted')
    this.name = 'AbortError'
  }
}

/** Cooperative cancellation flag checked between pages and before each long await. */
export class AbortFlag {
  private requested = false

  request(): void {
    this.requested = true
  }

  get isRequested(): boolean {
    return this.requested
  }

  /** Throws AbortError if cancellation has been requested. */
  checkpoint(): void {
    if (this.requested) throw new AbortError()
  }
}
