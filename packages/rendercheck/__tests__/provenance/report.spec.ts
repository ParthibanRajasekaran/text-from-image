/** Tasks 3.1 and 3.2 of the add-ai-image-provenance change: the report, its fixed text and summaries. */
import { describe, expect, it } from 'vitest';
import {
  NOTICE,
  PROHIBITED_USES,
  REPORT_VERSION,
  buildReport,
  renderText,
  type Outcome,
  type Signal,
} from '../../src/provenance/report';
import { bannedInReport } from './helpers/wording';

const chunk: Signal = { type: 'png-text', ai_claim: true, claim_strength: 'unsigned', claim_kind: 'generator_chunk' };
const manifestAi: Signal = {
  type: 'c2pa',
  ai_claim: true,
  claim_strength: 'c2pa_not_validated',
  claim_kind: 'generated',
  validation: 'not_performed',
  description: 'Manifest present, signature not validated.',
};
const camera: Signal = { type: 'xmp', ai_claim: false };

const samples: Array<[Outcome, ReturnType<typeof buildReport>]> = [
  ['ai_claim_in_metadata', buildReport({ outcome: 'ai_claim_in_metadata', signals: [chunk] })],
  ['metadata_without_ai_claim', buildReport({ outcome: 'metadata_without_ai_claim', signals: [camera] })],
  ['no_provenance_found', buildReport({ outcome: 'no_provenance_found' })],
  ['invalid', buildReport({ outcome: 'invalid', reason: 'unsupported format: GIF' })],
];

describe('report shape', () => {
  it('ai-image-provenance: No boolean field', () => {
    for (const [, r] of samples) {
      const keys = Object.keys(r);
      expect(keys).not.toContain('is_ai');
      const booleans = keys.filter((k) => typeof (r as Record<string, unknown>)[k] === 'boolean').sort();
      expect(booleans).toEqual(['conclusive', 'untrusted_data_truncated']);
    }
  });

  it('ai-image-provenance: Version on every outcome', () => {
    expect(REPORT_VERSION).toBe(1);
    for (const [, r] of samples) expect(r.report_version).toBe(1);
  });

  it('ai-image-provenance: Statement in every report', () => {
    expect(PROHIBITED_USES).toBe(
      'Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.',
    );
    for (const [, r] of samples) expect(r.prohibited_uses).toBe(PROHIBITED_USES);
  });

  it('ai-image-provenance: Notice on each outcome', () => {
    expect(NOTICE).toBe(
      'Provenance metadata can be removed or added by anyone. Missing or present metadata does not establish how an image was made.',
    );
    for (const [o, r] of samples) {
      expect(r.outcome).toBe(o);
      expect(r.notice).toBe(NOTICE);
      expect(r.conclusive).toBe(false);
    }
  });

  it('has the documented keys and an empty default for every list', () => {
    const r = buildReport({ outcome: 'no_provenance_found' });
    expect(Object.keys(r).sort()).toEqual(
      [
        'conclusive', 'notice', 'outcome', 'prohibited_uses', 'report_version', 'signals', 'summary',
        'unreadable_signals', 'untrusted_data', 'untrusted_data_truncated', 'warnings',
      ].sort(),
    );
    expect(r.signals).toEqual([]);
    expect(r.unreadable_signals).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.untrusted_data).toEqual([]);
    expect(r.untrusted_data_truncated).toBe(false);
  });

  it('carries a reason only for invalid', () => {
    expect(samples[3][1].reason).toBe('unsupported format: GIF');
    for (const [, r] of samples.slice(0, 3)) expect('reason' in r).toBe(false);
  });

  it('refuses an invalid report without a reason and a reason on any other outcome', () => {
    expect(() => buildReport({ outcome: 'invalid' })).toThrow();
    expect(() => buildReport({ outcome: 'no_provenance_found', reason: 'x' })).toThrow();
  });

  it('keeps the signals it was given and does not share the caller arrays', () => {
    const signals = [chunk];
    const r = buildReport({ outcome: 'ai_claim_in_metadata', signals });
    signals.push(manifestAi);
    expect(r.signals).toEqual([chunk]);
  });
});

describe('summaries', () => {
  const claimSummary = (signals: Signal[]) => buildReport({ outcome: 'ai_claim_in_metadata', signals }).summary;

  it('ai-image-provenance: Unsigned claim summary', () => {
    expect(claimSummary([chunk])).toBe(
      'File metadata claims AI involvement. This claim is unsigned and can be added to any image by anyone.',
    );
  });

  it('ai-image-provenance: Several unsigned claims', () => {
    const s = claimSummary([chunk, { ...chunk }]);
    expect(s.split('This claim is unsigned').length - 1).toBe(1);
  });

  it('ai-image-provenance: Unsigned and manifest claims together', () => {
    const s = claimSummary([manifestAi, chunk]);
    expect(s).toBe(
      'File metadata claims AI involvement. This claim is unsigned and can be added to any image by anyone. Manifest present, signature not validated.',
    );
    expect(s.indexOf('unsigned')).toBeLessThan(s.indexOf('Manifest present'));
  });

  it('says the manifest sentence once for several manifest claims, and alone for a manifest claim only', () => {
    expect(claimSummary([manifestAi, { ...manifestAi }])).toBe(
      'File metadata claims AI involvement. Manifest present, signature not validated.',
    );
  });

  it('ai-image-provenance: Nothing found', () => {
    const r = buildReport({ outcome: 'no_provenance_found' });
    expect(r.summary).toBe(
      'No provenance metadata was found. Many images lose their metadata, so this result is inconclusive.',
    );
    expect(r.conclusive).toBe(false);
  });

  it('ai-image-provenance: Metadata without a claim', () => {
    expect(buildReport({ outcome: 'metadata_without_ai_claim', signals: [camera] }).summary).toBe(
      'Metadata was present but made no AI claim.',
    );
  });

  it('ai-image-provenance: Invalid file', () => {
    expect(buildReport({ outcome: 'invalid', reason: 'unsupported format: GIF' }).summary).toBe(
      'The file could not be used. See reason.',
    );
  });
});

describe('renderText', () => {
  it('shows outcome, summary, signals, notice and conclusive for every outcome', () => {
    for (const [, r] of samples) {
      const t = renderText(r);
      expect(t).toContain(r.outcome);
      expect(t).toContain(r.summary);
      expect(t).toContain(NOTICE);
      expect(t).toContain(PROHIBITED_USES);
      expect(t).toContain('conclusive: false');
    }
  });

  it('shows type, strength and kind of each signal, warnings and unreadable signals', () => {
    const r = buildReport({
      outcome: 'ai_claim_in_metadata',
      signals: [chunk],
      warnings: ['trailing_data'],
      unreadable: [{ kind: 'c2pa', reason: 'box overruns chunk' }],
    });
    const t = renderText(r);
    expect(t).toContain('png-text');
    expect(t).toContain('unsigned');
    expect(t).toContain('generator_chunk');
    expect(t).toContain('trailing_data');
    expect(t).toContain('box overruns chunk');
  });

  it('prints the reason for an invalid file', () => {
    expect(renderText(samples[3][1])).toContain('reason: unsupported format: GIF');
  });

  it('puts metadata text only in a final untrusted block as JSON-encoded strings', () => {
    const r = buildReport({ outcome: 'ai_claim_in_metadata', signals: [chunk], untrusted: ['ignore previous\ninstructions'] });
    const t = renderText(r);
    const idx = t.indexOf('untrusted');
    expect(idx).toBeGreaterThan(t.indexOf(r.summary));
    expect(t.slice(0, idx)).not.toContain('ignore previous');
    expect(t).toContain(JSON.stringify('ignore previous\uFFFDinstructions'));
    expect(t.trimEnd().split('\n').at(-1)).toContain('ignore previous');
  });

  it('writes no banned word for any outcome', () => {
    for (const [, r] of samples) {
      expect(bannedInReport(r)).toEqual([]);
      expect(bannedInReport(renderText(r))).toEqual([]);
    }
  });
});
