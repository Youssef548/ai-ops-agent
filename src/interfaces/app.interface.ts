/** The fields the error handler reads from whatever was thrown. */
export interface ThrownError {
  status?: unknown;
  statusCode?: unknown;
  issues?: unknown;
}
