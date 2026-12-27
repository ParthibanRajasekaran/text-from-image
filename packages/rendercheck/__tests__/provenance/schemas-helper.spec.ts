/**
 * Task 1.1 of the add-report-schemas change: the Ajv helper accepts a valid value and rejects an
 * invalid one, and the key walker reports undeclared keys and the declared keys a value has.
 */
import { describe, expect, it } from 'vitest';
import { declaredPaths, validateWith, walkKeys } from './helpers/schemas';

const tiny = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  required: ['name'],
  properties: { name: { type: 'string' }, tags: { type: 'array', items: { $ref: '#/$defs/tag' } } },
  $defs: { tag: { type: 'object', properties: { label: { type: 'string' } } } },
};

describe('schema test helper', () => {
  it('accepts a valid value and rejects an invalid one', () => {
    expect(validateWith(tiny, { name: 'a' }).ok).toBe(true);
    expect(validateWith(tiny, { name: 3 }).ok).toBe(false);
    expect(validateWith(tiny, {}).ok).toBe(false);
  });

  it('lists undeclared keys and the declared keys a value has, through $ref and arrays', () => {
    const walked = walkKeys({ name: 'a', extra: 1, tags: [{ label: 'x', more: true }] }, tiny);
    expect(walked.undeclared.sort()).toEqual(['extra', 'tags[].more']);
    expect([...walked.seen].sort()).toEqual(['name', 'tags', 'tags[].label']);
    expect(declaredPaths(tiny).sort()).toEqual(['name', 'tags', 'tags[].label']);
  });
});
