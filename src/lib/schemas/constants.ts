// Postgres text and jsonb columns cannot hold a NUL character: the driver
// answers with an error that would surface as a 500, so input is checked first.
export const NUL_CHARACTER = '\u0000';
export const NUL_TEXT_MESSAGE = 'must not contain a NUL character';

// An escaped NUL in JSON text. JSON.stringify writes the character as the six
// characters \u0000; the leading lookbehind and the pair group skip a real
// backslash followed by the text "u0000", which Postgres accepts.
export const ESCAPED_NUL_IN_JSON = /(?<!\\)(?:\\\\)*\\u0000/;
export const NUL_JSON_MESSAGE =
  'must not contain a NUL character in any key or string';

export const INVALID_ENVIRONMENT_PREFIX = 'Invalid environment:\n';
