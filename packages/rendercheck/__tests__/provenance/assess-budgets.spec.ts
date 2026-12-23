/** Hostile-input budgets: bounded memory, a per-file inflate budget, a capped unreadable list, and per-instance JUMBF groups. */
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { checkProvenance, MAX_INFLATED_TOTAL_BYTES, MAX_UNREADABLE_LISTED } from '../../src/provenance';
import { boundedUntrustedCopy } from '../../src/provenance/assess';
import { readTextChunk } from '../../src/provenance/pngtext';
import { allFixtures } from './fixtures';
import { DAMAGED_DEFLATE, chunk, itxtChunk, simplePng, textChunk, ztxtRaw } from './builders/png';
import { ascii, concat, latin1, u16, u32, utf8 } from './builders/bytes';
import { comfyPrompt } from './builders/generators';
import { baseJpeg, insertAfterApp0, mpfSegment, segment, xmpSegment } from './builders/jpeg';
import { iptc, xmpPacket } from './builders/xmp';
import { jpegWithManifest, manifest, manifestStore } from './builders/jumbf';

const ALL = allFixtures();
const MIB = 1024 * 1024;
const TRAINED = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const deflate = (b: Uint8Array): Uint8Array => Uint8Array.from(zlib.deflateSync(b, { level: 9 }));
const zeros = (n: number): Uint8Array => deflate(Buffer.alloc(n));
const unreadableChunk = (key: string, compressed: Uint8Array): Uint8Array => ztxtRaw(key, compressed);

describe('boundedUntrustedCopy', () => {
  it('keeps at most 513 code points, so exactly 512 can be told from more', () => {
    expect([...boundedUntrustedCopy('a'.repeat(512))]).toHaveLength(512);
    expect([...boundedUntrustedCopy('a'.repeat(513))]).toHaveLength(513);
    expect([...boundedUntrustedCopy('a'.repeat(1_000_000))]).toHaveLength(513);
    expect(boundedUntrustedCopy('')).toBe('');
  });

  it('counts code points and keeps lone surrogates', () => {
    const emoji = '\u{1F600}'.repeat(600);
    expect([...boundedUntrustedCopy(emoji)]).toHaveLength(513);
    const lone = `a\uD800b\uDC00${'c'.repeat(600)}`;
    expect(boundedUntrustedCopy(lone).startsWith('a\uD800b\uDC00c')).toBe(true);
  });
});

describe('assess: untrusted text is cut while it is collected', () => {
  it('keeps an entry to 512 code points with the flag, and stops after 4,096 code points', () => {
    const big = comfyPrompt('x'.repeat(5000));
    const many = Array.from({ length: 12 }, () => textChunk('prompt', big));
    const r = checkProvenance(simplePng({ before: many }));
    expect(r.signals).toHaveLength(12);
    expect(r.untrusted_data).toHaveLength(8);
    expect(r.untrusted_data.every((e) => [...e.text].length === 512 && e.truncated)).toBe(true);
    expect(r.untrusted_data_truncated).toBe(true);
  });

  it('does not set the report flag when the budget is exactly spent and nothing more follows', () => {
    const exact = textChunk('parameters', `${'p'.repeat(485)}\nSteps: 1, Sampler: x`); // 512 characters
    const r = checkProvenance(simplePng({ before: Array.from({ length: 8 }, () => exact) }));
    expect(r.untrusted_data).toHaveLength(8);
    expect(r.untrusted_data_truncated).toBe(false);
  });

  it('is cheap in memory and time for 500 big compressed prompt chunks', () => {
    const json = comfyPrompt('a'.repeat(1_000_000));
    const c = ztxtRaw('prompt', deflate(latin1(json)));
    const bytes = simplePng({ before: Array.from({ length: 500 }, () => c) });
    const rssBefore = process.memoryUsage().rss;
    const t0 = Date.now();
    const r = checkProvenance(bytes);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(process.memoryUsage().rss - rssBefore).toBeLessThan(300 * MIB);
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.untrusted_data.length).toBeLessThanOrEqual(9);
  });

  it('is cheap in memory and time for 500 compressed XMP packets with a million-character source type', () => {
    const packet = xmpPacket({ value: 'u'.repeat(1_000_000) });
    const c = itxtChunk('XML:com.adobe.xmp', packet, true);
    const bytes = simplePng({ before: Array.from({ length: 500 }, () => c) });
    const rssBefore = process.memoryUsage().rss;
    const t0 = Date.now();
    const r = checkProvenance(bytes);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(process.memoryUsage().rss - rssBefore).toBeLessThan(300 * MIB);
    expect(r.outcome).toBe('metadata_without_ai_claim');
    expect(r.untrusted_data.length).toBeLessThanOrEqual(9);
  });
});

describe('readTextChunk: the per-file inflate budget', () => {
  it('charges each compressed chunk and refuses the one that does not fit, with a static reason', () => {
    const budget = { remaining: 2 * MIB };
    const c = ztxtRaw('k', zeros(MIB)).subarray(8, -4);
    expect(readTextChunk('zTXt', c, budget).ok).toBe(true);
    expect(budget.remaining).toBe(MIB);
    expect(readTextChunk('zTXt', c, budget).ok).toBe(true);
    expect(budget.remaining).toBe(0);
    const r = readTextChunk('zTXt', c, budget);
    expect(r).toEqual({ ok: false, reason: 'inflate budget for the file is used up' });
  });

  it('does not inflate past what is left, and says the budget is the reason', () => {
    const budget = { remaining: MIB / 2 };
    const r = readTextChunk('zTXt', ztxtRaw('k', zeros(MIB)).subarray(8, -4), budget);
    expect(r).toEqual({ ok: false, reason: 'inflate budget for the file is used up' });
    expect(budget.remaining).toBe(0);
    const bomb = { remaining: MIB / 2 };
    expect(readTextChunk('zTXt', ztxtRaw('k', zeros(1_500_000)).subarray(8, -4), bomb)).toEqual({ ok: false, reason: 'inflate budget for the file is used up' });
    const full = { remaining: 5 * MIB };
    expect(readTextChunk('zTXt', ztxtRaw('k', zeros(1_500_000)).subarray(8, -4), full)).toEqual({ ok: false, reason: 'text chunk inflates past 1 MiB' });
    expect(full.remaining).toBe(4 * MIB);
    const none = { remaining: 0 };
    expect(readTextChunk('zTXt', ztxtRaw('k', zeros(10)).subarray(8, -4), none).ok).toBe(false);
  });

  it('does not charge an uncompressed value', () => {
    const budget = { remaining: 10 };
    expect(readTextChunk('tEXt', textChunk('k', 'x'.repeat(1000)).subarray(8, -4), budget).ok).toBe(true);
    expect(budget.remaining).toBe(10);
  });

  it('works without a budget as before', () => {
    expect(readTextChunk('zTXt', ztxtRaw('k', zeros(1000)).subarray(8, -4)).ok).toBe(true);
  });
});

describe('assess: inflate budget for the file', () => {
  const note = (n: number): Uint8Array => unreadableChunk('note', zeros(n));
  const kinds = (r: ReturnType<typeof checkProvenance>) => r.unreadable_signals.map((u) => u.reason);

  it('allows exactly 32 MiB in total and refuses one byte more', () => {
    expect(MAX_INFLATED_TOTAL_BYTES).toBe(32 * MIB);
    const full = Array.from({ length: 31 }, () => note(MIB));
    const exact = checkProvenance(simplePng({ before: [...full, note(MIB - 1), note(1)] }));
    expect(exact.unreadable_signals).toEqual([]);
    expect(exact.warnings).not.toContain('scan_incomplete');
    const over = checkProvenance(simplePng({ before: [...full, note(MIB - 1), note(1), note(1)] }));
    expect(kinds(over)).toEqual(['inflate budget for the file is used up']);
    expect(over.warnings).toContain('scan_incomplete');
  });

  it('finishes ten thousand compressed 1 MiB XMP chunks quickly, and cheap chunks around them still count', () => {
    const xmp = itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: TRAINED, title: 'a'.repeat(900_000) }), true);
    const before = textChunk('prompt', comfyPrompt());
    const after = textChunk('parameters', 'a cat\nSteps: 20, Sampler: Euler');
    const bytes = simplePng({ before: [before, ...Array.from({ length: 9_996 }, () => xmp), after] });
    const t0 = Date.now();
    const r = checkProvenance(bytes);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(r.outcome).toBe('ai_claim_in_metadata');
    // The prompt before and the parameters after both count, and so do the XMP packets that fit the budget.
    expect(r.signals.filter((s) => s.type === 'png-text')).toHaveLength(2);
    expect(r.signals.filter((s) => s.type === 'xmp').length).toBeGreaterThan(0);
    expect(r.warnings).toContain('scan_incomplete');
    expect(r.unreadable_signals.some((u) => u.kind === 'xmp')).toBe(true);
    expect(r.unreadable_signals.length).toBe(MAX_UNREADABLE_LISTED + 1);
  });

  it('lists a budget refusal by its key: xmp for XML:com.adobe.xmp, png-text for the rest', () => {
    const full = Array.from({ length: 32 }, () => note(MIB));
    const r = checkProvenance(simplePng({ before: [...full, itxtChunk('XML:com.adobe.xmp', xmpPacket({ value: TRAINED }), true), ztxtRaw('prompt', zeros(10))] }));
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['xmp', 'png-text']);
    expect(r.signals).toEqual([]);
  });

  it('charges a bomb that fails at 1 MiB, so many of them cannot cost unbounded work', () => {
    const bomb = ztxtRaw('prompt', zeros(1_500_000));
    const t0 = Date.now();
    const r = checkProvenance(simplePng({ before: Array.from({ length: 5_000 }, () => bomb) }));
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(r.warnings).toContain('scan_incomplete');
    expect(r.outcome).toBe('no_provenance_found');
  });
});

describe('assess: the unreadable list is capped', () => {
  it('lists the first 100 and one aggregate entry for the rest, without changing the outcome', () => {
    const bad = ztxtRaw('x', DAMAGED_DEFLATE);
    const r = checkProvenance(simplePng({ before: Array.from({ length: 9_000 }, () => bad) }));
    expect(r.unreadable_signals).toHaveLength(MAX_UNREADABLE_LISTED + 1);
    expect(r.unreadable_signals[MAX_UNREADABLE_LISTED]).toEqual({ kind: 'png-text', reason: '8900 more unreadable signals not listed' });
    expect(r.outcome).toBe('no_provenance_found');
  });

  it('lists exactly 100 without an aggregate, and keeps a claim after the cap', () => {
    const bad = ztxtRaw('x', DAMAGED_DEFLATE);
    const exact = checkProvenance(simplePng({ before: Array.from({ length: 100 }, () => bad) }));
    expect(exact.unreadable_signals).toHaveLength(100);
    expect(exact.unreadable_signals.every((u) => !u.reason.includes('more unreadable'))).toBe(true);
    const r = checkProvenance(simplePng({ before: [...Array.from({ length: 200 }, () => bad), textChunk('prompt', comfyPrompt())] }));
    expect(r.unreadable_signals).toHaveLength(101);
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });

  it('uses the kind various when the unlisted ones differ', () => {
    const badStore = chunk('caBX', new Uint8Array([1]));
    const bad = ztxtRaw('x', DAMAGED_DEFLATE);
    const list = [...Array.from({ length: 100 }, () => bad), badStore, bad];
    const r = checkProvenance(simplePng({ before: list }));
    expect(r.unreadable_signals[100]).toEqual({ kind: 'various', reason: '2 more unreadable signals not listed' });
  });
});

describe('assess: JPEG manifests are joined one instance at a time', () => {
  it('reads an intact AI manifest beside a junk APP11 instance, and lists the junk', () => {
    const good = jpegWithManifest(manifestStore(manifest({ actions: [{ digitalSourceType: TRAINED }] })));
    const junk = segment(0xeb, concat(ascii('JP'), u16(0x63), u32(7), Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8)));
    const r = checkProvenance(insertAfterApp0(good, [junk]));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.signals).toHaveLength(1);
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['c2pa']);
  });

  it('lists each bad instance once and keeps the good ones in order', () => {
    const store = (t: string) => manifestStore(manifest({ actions: [{ digitalSourceType: t }] }));
    const seg = (inst: number, seq: number, b: Uint8Array) => segment(0xeb, concat(ascii('JP'), u16(inst), u32(seq), b));
    const junk = (inst: number) => seg(inst, 9, Uint8Array.of(0, 0, 0, 8, 0x6a, 0x75, 0x6d, 0x62));
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [seg(1, 1, store(CAMERA)), junk(2), seg(3, 1, store(TRAINED)), junk(4)]));
    expect(r.signals.map((s) => s.ai_claim)).toEqual([false, true]);
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['c2pa', 'c2pa']);
  });
});

describe('assess: closing gaps found by mutation', () => {
  it('reads a non-claim source type then an AI one in one packet as two signals and a claim', () => {
    const packet = xmpPacket({ value: CAMERA, form: 'attribute', extraChildren: `<Iptc4xmpExt:DigitalSourceType>${TRAINED}</Iptc4xmpExt:DigitalSourceType>` });
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [xmpSegment(packet)]));
    expect(r.signals.map((s) => s.ai_claim)).toEqual([false, true]);
    expect(r.outcome).toBe('ai_claim_in_metadata');
  });

  it('does not treat XML:com.adobe.xmp2 or XML:com.adobe.XMP as XMP', () => {
    for (const key of ['XML:com.adobe.xmp2', 'XML:com.adobe.XMP']) {
      const r = checkProvenance(simplePng({ before: [itxtChunk(key, xmpPacket({ value: TRAINED }))] }));
      expect(r.signals, key).toEqual([]);
    }
  });

  it('keeps a claim packet after an unreadable JPEG XMP packet', () => {
    const bad = xmpSegment('<x:xmpmeta xmlns:x="adobe:ns:meta/"><a></x:xmpmeta>');
    const r = checkProvenance(insertAfterApp0(baseJpeg(), [bad, xmpSegment(xmpPacket({ value: TRAINED }))]));
    expect(r.outcome).toBe('ai_claim_in_metadata');
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['xmp']);
  });

  it('keeps the multi-picture warning on an invalid JPEG', () => {
    const jpeg = insertAfterApp0(baseJpeg(), [mpfSegment()]);
    const r = checkProvenance(jpeg.subarray(0, jpeg.length - 40));
    expect(r.outcome).toBe('invalid');
    expect(r.warnings).toEqual(['embedded_image_not_scanned']);
  });

  it('does not clear earlier signals when a later XMP packet is unreadable', () => {
    const bad = itxtChunk('XML:com.adobe.xmp', '<!DOCTYPE x><x/>');
    const r = checkProvenance(simplePng({ before: [textChunk('prompt', comfyPrompt()), bad] }));
    expect(r.signals).toHaveLength(1);
    expect(r.unreadable_signals.map((u) => u.kind)).toEqual(['xmp']);
  });

  it('lists 20 signals for values-20x512', () => {
    const f = ALL.find((x) => x.name === 'values-20x512')!;
    const r = checkProvenance(f.bytes);
    expect(r.signals).toHaveLength(20);
    expect(r.signals.every((s) => s.ai_claim)).toBe(true);
  });

  it('gives two identical prompt chunks two signals and two entries', () => {
    const c = textChunk('prompt', comfyPrompt());
    const r = checkProvenance(simplePng({ before: [c, c] }));
    expect(r.signals).toHaveLength(2);
    expect(r.untrusted_data).toHaveLength(2);
  });
});

void utf8;
