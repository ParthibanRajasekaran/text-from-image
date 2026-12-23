/**
 * Deciding whether a source type value (an XMP `DigitalSourceType`, or the same value on a manifest
 * action) is an AI claim. The match is on the exact full URI: the scheme and the case must be exact,
 * and a bare term name is not enough. Pure function, never throws.
 */

export type SourceTypeClass = { ai: true; kind: 'generated' | 'composited_or_edited' } | { ai: false };

const IPTC = 'http://cv.iptc.org/newscodes/digitalsourcetype/';
const C2PA = 'http://c2pa.org/digitalsourcetype/';

/** Own-property lookups only, so a value such as `__proto__` or `constructor` can never match. */
const AI_TERMS = new Map<string, 'generated' | 'composited_or_edited'>([
  [`${IPTC}trainedAlgorithmicMedia`, 'generated'],
  [`${C2PA}trainedAlgorithmicData`, 'generated'],
  [`${IPTC}compositeWithTrainedAlgorithmicMedia`, 'composited_or_edited'],
  [`${IPTC}compositeSynthetic`, 'composited_or_edited'],
]);

export function classifySourceType(value: string): SourceTypeClass {
  const kind = AI_TERMS.get(value);
  return kind === undefined ? { ai: false } : { ai: true, kind };
}
