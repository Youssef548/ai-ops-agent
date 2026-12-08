// The one way code outside a schema file reaches zod: the error class, so the
// app's error handler can tell a validation failure from any other error.
export { ZodError } from 'zod';
