/**
 * A problem with user-supplied input, such as a missing field or a malformed key.
 * API controllers answer it with a 400; any other error is a 500.
 */
export class InvalidInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInputError";
  }
}

/**
 * The workspace's plan doesn't allow this: no investigations left this month, an incident's
 * AI runs used up, or no monitored services left. API controllers answer it with a 402.
 */
export class PlanLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanLimitError";
  }
}
