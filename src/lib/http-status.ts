// HTTP status codes the app sends. Shared basics: no feature owns them.
export const HttpStatuses = {
  OK: 200,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;
export type HttpStatus = (typeof HttpStatuses)[keyof typeof HttpStatuses];

// The range of codes that mean an error (4xx and 5xx).
export const MIN_ERROR_STATUS = 400;
export const MAX_ERROR_STATUS = 599;
