/**
 * A domain error: the thing asked for does not exist. It carries no HTTP
 * status; the app's error handler decides how a caller sees it.
 */
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
