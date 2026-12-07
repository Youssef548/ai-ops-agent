import { HttpStatuses } from './http-status.js';

/** An error whose status the app's error handler sends to the client. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(HttpStatuses.NOT_FOUND, message);
    this.name = 'NotFoundError';
  }
}
