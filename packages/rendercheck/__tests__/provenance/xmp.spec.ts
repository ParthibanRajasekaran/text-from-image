/**
 * Tasks 7.1 to 7.3 of the add-ai-image-provenance change: the XMP packet reader. It takes the packet
 * bytes (after the APP1 header) and returns the raw source type values and whether a remote manifest
 * reference is present. Whether a value is an AI claim is decided elsewhere (sourcetypes.ts).
 */
import { describe, expect, it } from 'vitest';
import { iptc, IPTC_NS, xmpPacket } from './builders/xmp';
import { MAX_XMP_PACKET_BYTES } from '../../src/provenance/limits';
import { MAX_ELEMENT_DEPTH, readXmp, type XmpRead } from '../../src/provenance/xmp';

const enc = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, 'utf8'));
const read = (s: string): XmpRead => readXmp(enc(s));
const types = (s: string): string[] => {
  const r = read(s);
  if (!r.ok) throw new Error(`unexpected failure: ${r.reason}`);
  return r.sourceTypes;
};
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const DCT = 'http://purl.org/dc/terms/';
const TRAINED = iptc('trainedAlgorithmicMedia');
/** A minimal wrapper around a Description body, with the IPTC, rdf and dcterms namespaces declared. */
const doc = (body: string, attrs = ''): string =>
  `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="${RDF}"><rdf:Description xmlns:I="${IPTC_NS}" xmlns:dcterms="${DCT}" ${attrs}>${body}</rdf:Description></rdf:RDF></x:xmpmeta>`;

describe('readXmp: what counts as a source type', () => {
  it('ai-image-provenance: XMP packet without a source type', () => {
    expect(read(xmpPacket({}))).toEqual({ ok: true, sourceTypes: [], remoteManifest: false });
  });

  it.each(['attribute', 'element', 'resource'] as const)('reads the %s form', (form) => {
    expect(read(xmpPacket({ value: TRAINED, form }))).toEqual({ ok: true, sourceTypes: [TRAINED], remoteManifest: false });
  });

  it('returns the raw value without judging it', () => {
    expect(types(xmpPacket({ value: iptc('digitalCapture') }))).toEqual([iptc('digitalCapture')]);
    expect(types(xmpPacket({ value: 'trainedAlgorithmicMedia' }))).toEqual(['trainedAlgorithmicMedia']);
  });

  it('accepts another prefix bound to the same namespace', () => {
    for (const form of ['attribute', 'element', 'resource'] as const) {
      expect(types(xmpPacket({ value: TRAINED, form, prefix: 'iptcExt' }))).toEqual([TRAINED]);
    }
  });

  it('accepts the namespace as the default namespace of the element', () => {
    expect(types(doc(`<DigitalSourceType xmlns="${IPTC_NS}">${TRAINED}</DigitalSourceType>`))).toEqual([TRAINED]);
  });

  it('ignores a same-named element or attribute in another namespace', () => {
    expect(types(doc(`<o:DigitalSourceType xmlns:o="http://example.com/other/">${TRAINED}</o:DigitalSourceType>`))).toEqual([]);
    expect(types(doc('', `xmlns:o="http://example.com/other/" o:DigitalSourceType="${TRAINED}"`))).toEqual([]);
  });

  it('ignores the Iptc4xmpExt prefix when it is bound to a different URI', () => {
    expect(types(doc(`<Iptc4xmpExt:DigitalSourceType xmlns:Iptc4xmpExt="http://example.com/x/">${TRAINED}</Iptc4xmpExt:DigitalSourceType>`))).toEqual([]);
  });

  it('ignores near-miss namespace URIs', () => {
    for (const ns of [IPTC_NS.replace('http:', 'https:'), IPTC_NS.slice(0, -1), IPTC_NS.toLowerCase().replace('iptc4xmpext', 'iptc4xmpext2'), `${IPTC_NS} `.trim() + 'x']) {
      expect(types(`<r xmlns:I="${ns}" I:DigitalSourceType="${TRAINED}"/>`)).toEqual([]);
    }
  });

  it('ignores a lower-case attribute name', () => {
    expect(types(doc('', `I:digitalsourcetype="${TRAINED}" I:DIGITALSOURCETYPE="${TRAINED}"`))).toEqual([]);
  });

  it('stops matching where the default namespace is undeclared with xmlns=""', () => {
    expect(types(`<r xmlns="${IPTC_NS}"><s xmlns=""><DigitalSourceType>${TRAINED}</DigitalSourceType></s><DigitalSourceType>${TRAINED}</DigitalSourceType></r>`)).toEqual([TRAINED]);
  });

  it('ignores an rdf:resource on an element that is not a source type or a provenance reference', () => {
    expect(types(doc(`<I:Other rdf:resource="${TRAINED}"/><dc:title xmlns:dc="http://purl.org/dc/elements/1.1/" rdf:resource="${TRAINED}"/>`))).toEqual([]);
    expect(read(doc('<I:Other rdf:resource="https://example.com/m.c2pa"/>'))).toMatchObject({ remoteManifest: false });
  });

  it('does not end a comment at the first double hyphen', () => {
    expect(types(doc(`<!-- a -- <I:DigitalSourceType>${TRAINED}</I:DigitalSourceType> -->`))).toEqual([]);
  });

  it('ignores a name that is not exactly DigitalSourceType', () => {
    expect(types(doc(`<I:digitalsourcetype>${TRAINED}</I:digitalsourcetype><I:DigitalSourceTypes>${TRAINED}</I:DigitalSourceTypes><I:XDigitalSourceType>${TRAINED}</I:XDigitalSourceType>`))).toEqual([]);
  });

  it('ignores an unprefixed attribute (no namespace) and an unbound prefix', () => {
    expect(types(`<r xmlns="${IPTC_NS}" DigitalSourceType="${TRAINED}"/>`)).toEqual([]);
    expect(types(`<r Z:DigitalSourceType="${TRAINED}"/>`)).toEqual([]);
  });

  it('applies a prefix only inside the element that declares it', () => {
    const inner = `<a><b xmlns:J="${IPTC_NS}" J:DigitalSourceType="${TRAINED}"/><c J:DigitalSourceType="${iptc('compositeSynthetic')}"/></a>`;
    expect(types(inner)).toEqual([TRAINED]);
  });

  it('restores an outer binding after an inner rebinding closes', () => {
    const body = `<r xmlns:I="${IPTC_NS}"><s xmlns:I="http://example.com/other/" I:DigitalSourceType="first"/><t I:DigitalSourceType="second"/></r>`;
    expect(types(body)).toEqual(['second']);
  });

  it('lets the xmlns declaration follow the attribute that uses it', () => {
    expect(types(`<r I:DigitalSourceType="${TRAINED}" xmlns:I="${IPTC_NS}"/>`)).toEqual([TRAINED]);
  });

  it('trims whitespace around values', () => {
    expect(types(doc(`<I:DigitalSourceType>\n  ${TRAINED}\t\n</I:DigitalSourceType>`))).toEqual([TRAINED]);
    expect(types(doc('', `I:DigitalSourceType="  ${TRAINED} "`))).toEqual([TRAINED]);
    expect(types(doc('<I:DigitalSourceType rdf:resource=" ' + TRAINED + ' "/>'))).toEqual([TRAINED]);
  });

  it('reads single-quoted attributes', () => {
    expect(types(doc('', `I:DigitalSourceType='${TRAINED}'`))).toEqual([TRAINED]);
  });

  it('skips empty values and an element with no text and no resource', () => {
    expect(types(doc('<I:DigitalSourceType/><I:DigitalSourceType>  </I:DigitalSourceType><I:DigitalSourceType></I:DigitalSourceType>', 'I:DigitalSourceType=""'))).toEqual([]);
  });

  it('reads the rdf:resource attribute whatever prefix binds the rdf namespace', () => {
    expect(types(doc(`<I:DigitalSourceType xmlns:q="${RDF}" q:resource="${TRAINED}"/>`))).toEqual([TRAINED]);
  });

  it('ignores a resource attribute in another namespace', () => {
    expect(types(doc(`<I:DigitalSourceType xmlns:q="http://example.com/x/" q:resource="${TRAINED}"/>`))).toEqual([]);
  });

  it('returns two source types in document order', () => {
    const r = read(doc(`<I:DigitalSourceType>${iptc('digitalCapture')}</I:DigitalSourceType><I:DigitalSourceType rdf:resource="${TRAINED}"/>`, `I:DigitalSourceType="${iptc('compositeSynthetic')}"`));
    expect(r).toEqual({ ok: true, sourceTypes: [iptc('compositeSynthetic'), iptc('digitalCapture'), TRAINED], remoteManifest: false });
  });

  it('decodes the predefined and numeric character references, and leaves unknown ones alone', () => {
    expect(types(doc('', 'I:DigitalSourceType="a&amp;b&lt;&gt;&quot;&apos;"'))).toEqual(['a&b<>"\'']);
    expect(types(doc('', 'I:DigitalSourceType="&#104;ttp&#x3A;//x &#9731; &foo; &#xD800; &#99999999; &#0;"'))).toEqual(['http://x \u2603 &foo; &#xD800; &#99999999; &#0;']);
  });

  it('decodes a megabyte of ampersands in linear time', () => {
    const start = Date.now();
    expect(types(`<r xmlns:I="${IPTC_NS}" I:DigitalSourceType="${'&'.repeat(MAX_XMP_PACKET_BYTES - 200)}"/>`)).toEqual(['&'.repeat(MAX_XMP_PACKET_BYTES - 200)]);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('is not confused by markup characters inside attribute values', () => {
    expect(types(doc('', `a="<!-- " I:DigitalSourceType="${TRAINED}" b=" -->" c="<![CDATA[" d="]]>"`))).toEqual([TRAINED]);
    expect(types(doc('', `a="x>y" I:DigitalSourceType="${TRAINED}"`))).toEqual([TRAINED]);
  });

  it('concatenates the direct text of an element around a comment', () => {
    expect(types(doc('<I:DigitalSourceType>http://a<!-- note -->b</I:DigitalSourceType>'))).toEqual(['http://ab']);
  });

  it('reads the same value out of a packet written with a UTF-8 byte order mark', () => {
    const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, ...enc(xmpPacket({ value: TRAINED }))]);
    expect(readXmp(bytes)).toEqual({ ok: true, sourceTypes: [TRAINED], remoteManifest: false });
  });

  it('reads non-ASCII text in the rest of the packet', () => {
    expect(types(xmpPacket({ value: TRAINED, title: 'Bild \u00fcber \u65e5\u672c\u8a9e \u{1F600}' }))).toEqual([TRAINED]);
  });
});

describe('readXmp: comments and CDATA are stripped before matching', () => {
  const commented = `<I:DigitalSourceType>${TRAINED}</I:DigitalSourceType>`;
  it('gives no signal for a term inside a comment', () => {
    expect(types(doc(`<!-- ${commented} -->`))).toEqual([]);
    expect(types(doc('', '') + `<!-- I:DigitalSourceType="${TRAINED}" -->`)).toEqual([]);
    expect(read(doc('<!-- <dcterms:provenance>https://example.com/m.c2pa</dcterms:provenance> -->'))).toMatchObject({ ok: true, remoteManifest: false });
  });

  it('gives no signal for a term inside CDATA', () => {
    expect(types(doc(`<dc:description xmlns:dc="http://purl.org/dc/elements/1.1/"><![CDATA[${commented}]]></dc:description>`))).toEqual([]);
  });

  it('reads the text of a CDATA section inside a source type element as its value', () => {
    expect(types(doc(`<I:DigitalSourceType><![CDATA[${TRAINED}]]></I:DigitalSourceType>`))).toEqual([TRAINED]);
    expect(types(doc(`<I:DigitalSourceType><![CDATA[a&amp;b]]></I:DigitalSourceType>`))).toEqual(['a&amp;b']);
  });

  it('still reads a real signal that sits after a comment or CDATA', () => {
    expect(types(doc(`<!-- a --><![CDATA[ b ]]>${commented}<!-- c -->`))).toEqual([TRAINED]);
  });

  it('does not let a comment hide the markup after its first closing marker', () => {
    expect(types(doc(`<!-- a -- b -->${commented}`))).toEqual([TRAINED]);
  });

  it('does not treat a comment-like text as ending early at ]]> or --> in CDATA and comments respectively', () => {
    expect(types(doc(`<![CDATA[ --> ${commented} ]]>`))).toEqual([]);
    expect(types(doc(`<!-- ]]> ${commented} -->`))).toEqual([]);
  });

  it('does not decode a DOCTYPE or ENTITY that only appears inside a comment or CDATA', () => {
    expect(read(doc('<!-- <!DOCTYPE x [<!ENTITY a "b">]> -->'))).toMatchObject({ ok: true });
    expect(read(doc('<![CDATA[<!DOCTYPE x>]]>'))).toMatchObject({ ok: true });
  });

  it('fails on an unterminated comment or CDATA section', () => {
    expect(read(doc('<!-- never closed ' + commented)).ok).toBe(false);
    expect(read(doc(`<![CDATA[ never closed ${commented}`)).ok).toBe(false);
  });
});

describe('readXmp: DOCTYPE and ENTITY are rejected', () => {
  const expectFail = (s: string) => {
    const r = read(s);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/DOCTYPE|ENTITY|declaration/);
  };

  it('rejects a DOCTYPE', () => {
    expectFail(xmpPacket({ value: TRAINED, prolog: '<!DOCTYPE x:xmpmeta SYSTEM "about:legacy-compat">\n' }));
  });

  it('rejects the entity fixture', () => {
    expectFail(xmpPacket({ prolog: '<!DOCTYPE x:xmpmeta [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>\n', title: '&b;' }));
  });

  it('rejects a bare ENTITY or any other declaration', () => {
    expectFail(doc('<!ENTITY a "b">'));
    expectFail(doc('<!ELEMENT a ANY>'));
    expectFail(doc('<!ATTLIST a b CDATA #IMPLIED>'));
  });

  it('rejects a lower-case doctype too', () => {
    expectFail(doc('<!doctype html>'));
    expectFail(doc('<!entity a "b">'));
  });

  it('rejects a billion-laughs packet without expanding it', () => {
    const lols = ['<!ENTITY l0 "lol">'];
    for (let i = 1; i <= 9; i++) lols.push(`<!ENTITY l${i} "${`&l${i - 1};`.repeat(10)}">`);
    const packet = `<?xml version="1.0"?><!DOCTYPE lolz [${lols.join('')}]><lolz>&l9;</lolz>`;
    const start = Date.now();
    expectFail(packet);
    expect(Date.now() - start).toBeLessThan(200);
  });

  it('does not expand entity references in text, even undeclared ones', () => {
    expect(types(doc('', 'I:DigitalSourceType="&l9;"'))).toEqual(['&l9;']);
  });
});

describe('readXmp: input that is not UTF-8 text, or too large', () => {
  it('accepts an empty packet and plain text with no markup', () => {
    expect(readXmp(new Uint8Array(0))).toEqual({ ok: true, sourceTypes: [], remoteManifest: false });
    expect(read('just some words')).toEqual({ ok: true, sourceTypes: [], remoteManifest: false });
    expect(readXmp(Uint8Array.from([0xef, 0xbb, 0xbf]))).toEqual({ ok: true, sourceTypes: [], remoteManifest: false });
  });

  it('rejects UTF-16 with a byte order mark, either order', () => {
    const text = xmpPacket({ value: TRAINED });
    const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
    const be = Buffer.from(le);
    be.swap16();
    be.writeUInt16BE(0xfeff, 0);
    for (const packet of [le, be]) {
      const r = readXmp(new Uint8Array(packet));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toMatch(/UTF-16/);
    }
  });

  it('rejects UTF-16 without a byte order mark', () => {
    expect(readXmp(new Uint8Array(Buffer.from('<a/>', 'utf16le'))).ok).toBe(false);
    expect(readXmp(Uint8Array.from([0x3c, 0x00])).ok).toBe(false);
  });

  it('rejects a stray NUL byte anywhere', () => {
    expect(readXmp(Uint8Array.from([...enc(doc('')), 0])).ok).toBe(false);
  });

  it('rejects invalid UTF-8', () => {
    expect(readXmp(Uint8Array.from([0x3c, 0x61, 0x2f, 0x3e, 0xc3, 0x28])).ok).toBe(false);
    expect(readXmp(Uint8Array.from([0xff, 0x3c, 0x61, 0x2f, 0x3e])).ok).toBe(false);
  });

  it('accepts a packet of exactly 1 MiB and rejects one a byte longer', () => {
    const base = enc(xmpPacket({ value: TRAINED }));
    const fill = (n: number): Uint8Array => {
      const out = new Uint8Array(n).fill(0x20);
      out.set(base, 0);
      return out;
    };
    expect(readXmp(fill(MAX_XMP_PACKET_BYTES))).toEqual({ ok: true, sourceTypes: [TRAINED], remoteManifest: false });
    const over = readXmp(fill(MAX_XMP_PACKET_BYTES + 1));
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.reason).toMatch(/1 MiB/);
  });
});

describe('readXmp: malformed and hostile markup', () => {
  it('fails on an unterminated tag, processing instruction or attribute value', () => {
    expect(read(`<a I:DigitalSourceType="${TRAINED}"`).ok).toBe(false);
    expect(read(`<a b="${TRAINED}`).ok).toBe(false);
    expect(read('<a><?xpacket never closed').ok).toBe(false);
    expect(read('<').ok).toBe(false);
    expect(read('< a/>').ok).toBe(false);
  });

  it('fails on an unquoted attribute value or an attribute with no value', () => {
    expect(read('<a b=c/>').ok).toBe(false);
    expect(read('<a b/>').ok).toBe(false);
    expect(read('<a ="x"/>').ok).toBe(false);
    expect(read('<a b= />').ok).toBe(false);
  });

  it('fails on a stray, mismatched or missing end tag, so structural damage cannot hide a claim', () => {
    const ns = `xmlns:I="${IPTC_NS}"`;
    for (const packet of [
      `<r ${ns}></x><s I:DigitalSourceType="${TRAINED}"/>`,
      `<r ${ns}><I:DigitalSourceType></q>${TRAINED}</I:DigitalSourceType></r>`,
      `<r ${ns}><a></a></r></r><I:DigitalSourceType>${TRAINED}</I:DigitalSourceType>`,
      `<a><b></a></b>`,
      `<a></A>`,
      `<a:b xmlns:a="u"></b>`,
      `<a ${ns}><I:DigitalSourceType>${TRAINED}`,
      `<a>`,
    ]) {
      const r = read(packet);
      expect(r.ok, packet).toBe(false);
      if (!r.ok && !packet.endsWith(TRAINED) && packet !== '<a>') expect(r.reason).toMatch(/end tag/);
    }
  });

  it('fails when an element is left open at the end of the packet', () => {
    const r = read(`<a xmlns:I="${IPTC_NS}"><I:DigitalSourceType>${TRAINED}`);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/unclosed|cut off|end/);
  });

  it('accepts whitespace before the closing angle bracket of an end tag', () => {
    expect(read('<a></a >').ok).toBe(true);
    expect(read('<a></a\n>').ok).toBe(true);
  });

  it('accepts matching end tags with the same prefixed name', () => {
    expect(types(`<a:b xmlns:a="u"><a:c></a:c></a:b>`)).toEqual([]);
  });

  it('fails on an empty prefix name in a namespace declaration, and never binds the default namespace with it', () => {
    expect(read(`<DigitalSourceType xmlns:="${IPTC_NS}">${TRAINED}</DigitalSourceType>`).ok).toBe(false);
  });

  it('does not trim namespace URIs', () => {
    for (const ns of [` ${IPTC_NS}`, `${IPTC_NS} `, `\n${IPTC_NS}\t`]) {
      expect(types(`<r xmlns:I="${ns}" I:DigitalSourceType="${TRAINED}"/>`)).toEqual([]);
      expect(types(`<DigitalSourceType xmlns="${ns}">${TRAINED}</DigitalSourceType>`)).toEqual([]);
    }
    expect(read(`<r xmlns:q=" ${DCT}" q:provenance="https://example.com/m"/>`)).toMatchObject({ remoteManifest: false });
  });

  it('still decodes character references in a namespace URI', () => {
    expect(types(`<r xmlns:I="${IPTC_NS.replace('http:', 'http&#58;')}" I:DigitalSourceType="${TRAINED}"/>`)).toEqual([TRAINED]);
  });

  it('ai-image-provenance: Claim in a Bag', () => {
    expect(types(doc(`<I:DigitalSourceType><rdf:Bag><rdf:li>${TRAINED}</rdf:li></rdf:Bag></I:DigitalSourceType>`))).toEqual([TRAINED]);
  });

  it('ai-image-provenance: Claim in a resource item', () => {
    expect(types(doc(`<I:DigitalSourceType><rdf:Seq><rdf:li rdf:resource="${TRAINED}"/></rdf:Seq></I:DigitalSourceType>`))).toEqual([TRAINED]);
    expect(types(doc(`<I:DigitalSourceType><rdf:Alt><rdf:li rdf:resource="${TRAINED}"></rdf:li></rdf:Alt></I:DigitalSourceType>`))).toEqual([TRAINED]);
  });

  it('ai-image-provenance: List with a non-AI value', () => {
    const capture = iptc('digitalCapture');
    expect(types(doc(`<I:DigitalSourceType><rdf:Bag><rdf:li>${capture}</rdf:li></rdf:Bag></I:DigitalSourceType>`))).toEqual([capture]);
  });

  it('ai-image-provenance: List elsewhere is not read', () => {
    expect(types(doc(`<I:Other><rdf:Bag><rdf:li>${TRAINED}</rdf:li></rdf:Bag></I:Other>`))).toEqual([]);
    expect(types(doc(`<rdf:Bag><rdf:li>${TRAINED}</rdf:li></rdf:Bag>`))).toEqual([]);
  });

  it('reads each item of a list and keeps the order', () => {
    const capture = iptc('digitalCapture');
    expect(types(doc(`<I:DigitalSourceType><rdf:Bag><rdf:li>${capture}</rdf:li><rdf:li>${TRAINED}</rdf:li><rdf:li>  </rdf:li></rdf:Bag></I:DigitalSourceType>`))).toEqual([capture, TRAINED]);
  });

  it('resolves the list namespace by declaration, not by prefix name', () => {
    const other = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="${RDF}"><r:Description xmlns:I="${IPTC_NS}"><I:DigitalSourceType><r:Bag><r:li>${TRAINED}</r:li></r:Bag></I:DigitalSourceType></r:Description></r:RDF></x:xmpmeta>`;
    expect(types(other)).toEqual([TRAINED]);
    const wrongNs = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><r:RDF xmlns:r="${RDF}"><r:Description xmlns:I="${IPTC_NS}" xmlns:q="urn:other"><I:DigitalSourceType><q:Bag><q:li>${TRAINED}</q:li></q:Bag></I:DigitalSourceType></r:Description></r:RDF></x:xmpmeta>`;
    expect(types(wrongNs)).toEqual([]);
  });

  it('needs both the list and its items in the RDF namespace', () => {
    const w = (body: string) => doc(body).replace('<rdf:Description', '<rdf:Description xmlns:q="urn:other"');
    expect(types(w(`<I:DigitalSourceType><q:Bag><rdf:li>${TRAINED}</rdf:li></q:Bag></I:DigitalSourceType>`))).toEqual([]);
    expect(types(w(`<I:DigitalSourceType><rdf:Bag><q:li>${TRAINED}</q:li></rdf:Bag></I:DigitalSourceType>`))).toEqual([]);
  });

  it('does not read a list nested inside a list item', () => {
    expect(types(doc(`<I:DigitalSourceType><rdf:Bag><rdf:li><rdf:Bag><rdf:li>${TRAINED}</rdf:li></rdf:Bag></rdf:li></rdf:Bag></I:DigitalSourceType>`))).toEqual([]);
  });

  it('a damaged list fails the packet like any other damage', () => {
    expect(read(doc(`<I:DigitalSourceType><rdf:Bag><rdf:li>${TRAINED}</rdf:Bag></I:DigitalSourceType>`)).ok).toBe(false);
  });

  it('fails on nesting deeper than the documented bound, without recursing', () => {
    const open = (n: number) => '<a>'.repeat(n);
    const deep = read(open(MAX_ELEMENT_DEPTH + 1));
    expect(deep.ok).toBe(false);
    if (!deep.ok) expect(deep.reason).toMatch(/nest/);
    // The depth counts elements open at one time.
    expect(read(open(MAX_ELEMENT_DEPTH) + '</a>'.repeat(MAX_ELEMENT_DEPTH)).ok).toBe(true);
    expect(read(open(300_000)).ok).toBe(false);
  });

  it('keeps the depth count balanced across siblings', () => {
    expect(read('<a/>'.repeat(10_000) + '<b></b>'.repeat(10_000)).ok).toBe(true);
  });

  it('reads a packet full of attributes within the size cap and still finds the signal', () => {
    const attrs = Array.from({ length: 60_000 }, (_, i) => `a${i}="v"`).join(' ');
    const r = read(`<r xmlns:I="${IPTC_NS}" ${attrs} I:DigitalSourceType="${TRAINED}"/>`);
    expect(r).toEqual({ ok: true, sourceTypes: [TRAINED], remoteManifest: false });
  });

  it('handles many namespace declarations on one element', () => {
    const decls = Array.from({ length: 20_000 }, (_, i) => `xmlns:p${i}="u${i}"`).join(' ');
    expect(types(`<r ${decls} xmlns:I="${IPTC_NS}" I:DigitalSourceType="${TRAINED}"/>`)).toEqual([TRAINED]);
  });

  it('never throws on mutated or random input', () => {
    let seed = 12345;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    const base = enc(xmpPacket({ value: TRAINED, provenanceRef: 'https://example.com/m.c2pa', prolog: '<!-- x -->' }));
    for (let i = 0; i < 400; i++) {
      const copy = Uint8Array.from(base);
      for (let k = 0; k < 1 + rand(6); k++) copy[rand(copy.length)] = rand(256);
      const cut = copy.slice(0, rand(copy.length + 1));
      for (const input of [copy, cut]) {
        const r = readXmp(input);
        expect(typeof r.ok).toBe('boolean');
      }
    }
    for (let i = 0; i < 200; i++) {
      const junk = new Uint8Array(rand(300));
      for (let k = 0; k < junk.length; k++) junk[k] = [0x3c, 0x3e, 0x2f, 0x21, 0x2d, 0x22, 0x3d, 0x20, 0x3a, 0x26, 0x5b, 0x5d, 0x61][rand(13)];
      expect(typeof readXmp(junk).ok).toBe('boolean');
    }
  });
});

describe('readXmp: remote manifest reference', () => {
  // Reader level only: the report note is wired in a later task.
  const ref = 'https://example.com/manifest.c2pa';

  it('reports a dcterms:provenance attribute', () => {
    expect(read(xmpPacket({ provenanceRef: ref }))).toEqual({ ok: true, sourceTypes: [], remoteManifest: true });
  });

  it('reports an element with text', () => {
    expect(read(doc(`<dcterms:provenance>${ref}</dcterms:provenance>`))).toMatchObject({ ok: true, remoteManifest: true });
  });

  it('reports an element with an rdf:resource', () => {
    expect(read(doc(`<dcterms:provenance rdf:resource="${ref}"/>`))).toMatchObject({ ok: true, remoteManifest: true });
  });

  it('reports an element that wraps a child element', () => {
    expect(read(doc(`<dcterms:provenance><rdf:Description rdf:about="${ref}"/></dcterms:provenance>`))).toMatchObject({ ok: true, remoteManifest: true });
  });

  it('accepts another prefix bound to the dcterms namespace', () => {
    expect(read(`<r xmlns:q="${DCT}" q:provenance="${ref}"/>`)).toMatchObject({ remoteManifest: true });
    expect(read(`<q:provenance xmlns:q="${DCT}">${ref}</q:provenance>`)).toMatchObject({ remoteManifest: true });
  });

  it('ignores a provenance element in another namespace', () => {
    expect(read(`<q:provenance xmlns:q="http://example.com/x/">${ref}</q:provenance>`)).toMatchObject({ remoteManifest: false });
  });

  it('ignores provenance in another namespace, an unbound prefix, no prefix, or another local name', () => {
    expect(read(`<r xmlns:q="http://example.com/x/" q:provenance="${ref}"/>`)).toMatchObject({ remoteManifest: false });
    expect(read(`<r q:provenance="${ref}"/>`)).toMatchObject({ remoteManifest: false });
    expect(read(`<r provenance="${ref}"/>`)).toMatchObject({ remoteManifest: false });
    expect(read(`<r xmlns:q="${DCT}" q:Provenance="${ref}" q:provenances="${ref}"/>`)).toMatchObject({ remoteManifest: false });
    expect(read(`<r xmlns:q="${DCT.replace('http:', 'https:')}" q:provenance="${ref}"/>`)).toMatchObject({ remoteManifest: false });
  });

  it('does not count an empty reference', () => {
    expect(read(doc('<dcterms:provenance/><dcterms:provenance>  </dcterms:provenance>', 'dcterms:provenance=" "'))).toMatchObject({ remoteManifest: false });
  });

  it('reports the flag next to source types', () => {
    expect(read(xmpPacket({ value: TRAINED, provenanceRef: ref }))).toEqual({ ok: true, sourceTypes: [TRAINED], remoteManifest: true });
  });

  it('does not report the flag when the reference is only in a comment or CDATA', () => {
    expect(read(doc(`<!-- <dcterms:provenance>${ref}</dcterms:provenance> -->`))).toMatchObject({ remoteManifest: false });
    expect(read(doc(`<![CDATA[ dcterms:provenance="${ref}" ]]>`))).toMatchObject({ remoteManifest: false });
  });

  it('makes no network request', () => {
    const original = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (() => {
      calls++;
      throw new Error('network');
    }) as typeof fetch;
    try {
      expect(read(xmpPacket({ provenanceRef: ref })).ok).toBe(true);
    } finally {
      globalThis.fetch = original;
    }
    expect(calls).toBe(0);
  });
});
