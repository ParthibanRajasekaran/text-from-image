/** Task 3.4 of the add-ai-image-provenance change: the banned-wording helper has tests of its own. */
import { describe, expect, it } from 'vitest';
import { BANNED, bannedIn, bannedInReport, writtenText } from './helpers/wording';
import { NOTICE, PROHIBITED_USES } from '../../src/provenance/report';

describe('banned-wording helper', () => {
  it('finds every banned word and phrase, ignoring case', () => {
    for (const w of BANNED) {
      expect(bannedIn(`This is ${w.toUpperCase()}.`)).toContain(w);
      expect(bannedIn(`${w}`)).toContain(w);
    }
  });

  it('fails on a deliberately bad string', () => {
    expect(bannedIn('This image is not AI and is verified.')).toEqual(expect.arrayContaining(['not AI', 'verified']));
  });

  it('matches whole words only', () => {
    expect(bannedIn('realistic unreal cleanse safely identifiers trustedly')).toEqual([]);
    expect(bannedIn('so real, truly')).toEqual(['real']);
    expect(bannedIn('human-made')).toEqual(['human-made']);
  });

  it('passes the fixed notice, the prohibited-uses statement and the summaries', () => {
    for (const s of [
      NOTICE,
      PROHIBITED_USES,
      'File metadata claims AI involvement. This claim is unsigned and can be added to any image by anyone.',
      'Manifest present, signature not validated.',
      'Metadata was present but made no AI claim.',
      'No provenance metadata was found. Many images lose their metadata, so this result is inconclusive.',
      'The file could not be used. See reason.',
    ]) {
      expect(bannedIn(s)).toEqual([]);
    }
  });

  it('exempts untrusted_data but scans keys and every other value', () => {
    expect(bannedInReport({ untrusted_data: [{ text: 'realistic verified render' }], summary: 'ok' })).toEqual([]);
    expect(bannedInReport({ summary: 'verified' })).toEqual(['verified']);
    expect(bannedInReport({ safe: 'x' })).toEqual(['safe']);
    expect(bannedInReport({ nested: [{ reason: 'looks genuine' }] })).toEqual(['genuine']);
    expect(writtenText({ a: 'b' })).toEqual(['a', 'b']);
  });
});
