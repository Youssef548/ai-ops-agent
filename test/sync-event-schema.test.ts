import { describe, expect, it } from 'vitest';
import {
  ERROR_CODE_MAX_LENGTH,
  MARKETPLACE_MAX_LENGTH,
} from '../src/sync-events/constants.js';
import { syncEventInput } from '../src/sync-events/schemas/sync-event.schema.js';
import { EXTERNAL_ID_PREFIX } from './support/constants.js';
import { ESCAPED_NUL_TEXT, NUL } from './support/ingest.constants.js';
import { newSyncEvent } from './support/sync-event.fixtures.js';

const validEvent = () => newSyncEvent(`${EXTERNAL_ID_PREFIX}order`);

const issuePaths = (input: unknown): string[] => {
  const result = syncEventInput.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('syncEventInput', () => {
  it('accepts a valid event and defaults the payload to {}', () => {
    const result = syncEventInput.safeParse({
      ...validEvent(),
      payload: undefined,
    });

    expect(result.success).toBe(true);
    expect(result.data?.payload).toEqual({});
  });

  it.each([
    ['a missing externalEventId', { externalEventId: undefined }],
    // 'done' is a valid action status but not a sync event status: invalid on purpose.
    ['an unknown status', { status: 'done' }],
    ['an empty marketplace', { marketplace: '' }],
    [
      'a marketplace over its limit',
      { marketplace: 'm'.repeat(MARKETPLACE_MAX_LENGTH + 1) },
    ],
    [
      'an errorCode over its limit',
      { errorCode: 'e'.repeat(ERROR_CODE_MAX_LENGTH + 1) },
    ],
  ])('rejects %s', (_name, patch) => {
    const [field] = Object.keys(patch);

    expect(issuePaths({ ...validEvent(), ...patch })).toEqual([field]);
  });

  it.each([
    'marketplace',
    'externalEventId',
    'orderExternalId',
    'errorCode',
    'errorMessage',
  ])('rejects a NUL character in %s', (field) => {
    const event = { ...validEvent(), [field]: `a${NUL}b` };

    expect(issuePaths(event)).toEqual([field]);
  });

  it.each([
    ['a nested string value', { deep: { list: [`a${NUL}b`] } }],
    ['a key', { [`k${NUL}`]: 1 }],
  ])('rejects a NUL character in the payload (%s)', (_name, payload) => {
    expect(issuePaths({ ...validEvent(), payload })).toEqual(['payload']);
  });

  it('accepts the text backslash-u0000 in the payload, which is not a NUL', () => {
    const event = { ...validEvent(), payload: { note: ESCAPED_NUL_TEXT } };

    expect(syncEventInput.safeParse(event).success).toBe(true);
  });
});
