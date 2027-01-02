/**
 * XMP packets: finds `Iptc4xmpExt:DigitalSourceType` values and a `dcterms:provenance` reference with
 * a small hand-written tokenizer, not an XML library. Pure function over bytes. It never throws and
 * never fetches anything.
 *
 * Decisions, in one place:
 * - Namespaces are resolved from the `xmlns` declarations in scope, so any prefix bound to the IPTC
 *   namespace works and a same-named element in another namespace does not count. Unprefixed
 *   attributes have no namespace and never match.
 * - Comments and processing instructions are skipped by index scanning (no regex rewriting), so their
 *   contents produce no signal. CDATA sections are skipped too, except inside a source type or provenance
 *   element, where the text is read as part of the value, literally.
 * - Any `<!` declaration outside a comment or CDATA (DOCTYPE, ENTITY, ELEMENT, ATTLIST, any case) makes
 *   the packet unreadable. Character references are decoded for the five predefined names and numeric
 *   forms only; nothing is ever expanded from a declaration.
 * - Any damage is `ok: false`, and nothing read before it is returned, so damage cannot hide a claim:
 *   lexical (an unterminated comment, CDATA, tag, processing instruction or quoted value, an unquoted
 *   attribute, a tag with no name, an `xmlns:` with no prefix name) and structural (a stray or
 *   mismatched end tag, an element still open at the end of the packet).
 * - Namespace URIs are compared as written (after character references), never trimmed.
 * - A source type written as a list is read: each rdf:li (text or rdf:resource) inside an rdf:Bag, rdf:Seq
 *   or rdf:Alt that is a direct child of a DigitalSourceType element is its own value. Only that shape
 *   counts, so a list anywhere else gives no signal.
 * - Nesting is tracked with an explicit stack and capped at MAX_ELEMENT_DEPTH open elements.
 * - The only input forms are UTF-8 (with or without a byte order mark). UTF-16 and any NUL byte are
 *   unreadable.
 */
import { MAX_XMP_PACKET_BYTES } from './limits';

export type XmpRead =
  | { ok: true; sourceTypes: string[]; remoteManifest: boolean }
  | { ok: false; reason: string };

/** Most elements open at once. Real XMP nests fewer than twenty deep. */
export const MAX_ELEMENT_DEPTH = 256;

const IPTC_NS = 'http://iptc.org/std/Iptc4xmpExt/2008-02-29/';
const DCTERMS_NS = 'http://purl.org/dc/terms/';
const RDF_NS = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';

interface Frame {
  name: string;
  declared: string[];
  ds: boolean;
  /** An rdf:Bag, rdf:Seq or rdf:Alt directly inside a source type element. */
  list: boolean;
  /** An rdf:li of such a list: its value is read like a source type, but it holds no list of its own. */
  item: boolean;
  prov: boolean;
  text: string;
}

const fail = (reason: string): XmpRead => ({ ok: false, reason });
const isWs = (c: number): boolean => c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Decodes the predefined and numeric character references. Anything else is left as written. */
function decodeRefs(s: string): string {
  if (s.indexOf('&') < 0) return s;
  let out = '';
  let i = 0;
  while (i < s.length) {
    const amp = s.indexOf('&', i);
    if (amp < 0) break;
    out += s.slice(i, amp);
    // Look for the closing `;` only a few characters ahead, so a long run of `&` stays linear.
    let semi = -1;
    for (let k = amp + 1; k < s.length && k <= amp + 10; k++) {
      if (s.charCodeAt(k) === 0x3b) {
        semi = k;
        break;
      }
    }
    let rep: string | undefined;
    if (semi > amp) {
      const body = s.slice(amp + 1, semi);
      if (Object.prototype.hasOwnProperty.call(NAMED, body)) rep = NAMED[body];
      else if (/^#[0-9]+$/.test(body) || /^#x[0-9a-fA-F]+$/.test(body)) {
        const cp = body[1] === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) rep = String.fromCodePoint(cp);
      }
    }
    if (rep === undefined) {
      out += '&';
      i = amp + 1;
    } else {
      out += rep;
      i = semi + 1;
    }
  }
  return out + s.slice(i);
}

function decodePacket(packet: Uint8Array): string | XmpRead {
  if (packet.length > MAX_XMP_PACKET_BYTES) return fail('XMP packet is larger than 1 MiB');
  if (packet.length >= 2 && ((packet[0] === 0xff && packet[1] === 0xfe) || (packet[0] === 0xfe && packet[1] === 0xff))) {
    return fail('XMP packet is not UTF-8 text (UTF-16 byte order mark)');
  }
  if (packet.indexOf(0) >= 0) return fail('XMP packet is not UTF-8 text (contains NUL bytes)');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(packet);
  } catch {
    return fail('XMP packet is not valid UTF-8 text');
  }
}

export function readXmp(packet: Uint8Array): XmpRead {
  try {
    const decoded = decodePacket(packet);
    if (typeof decoded !== 'string') return decoded;
    return tokenize(decoded);
  } catch {
    return fail('XMP packet could not be read');
  }
}

function tokenize(s: string): XmpRead {
  const n = s.length;
  const sourceTypes: string[] = [];
  let remoteManifest = false;
  const stack: Frame[] = [];
  const bindings = new Map<string, string[]>();

  const resolve = (prefix: string): string | undefined => {
    const list = bindings.get(prefix);
    const uri = list === undefined ? undefined : list[list.length - 1];
    return uri === '' ? undefined : uri;
  };
  const close = (f: Frame): void => {
    for (const prefix of f.declared) bindings.get(prefix)?.pop();
    if (f.ds) {
      const v = decodeRefs(f.text).trim();
      if (v !== '') sourceTypes.push(v);
    }
    if (f.prov && decodeRefs(f.text).trim() !== '') remoteManifest = true;
  };

  let i = 0;
  while (i < n) {
    const lt = s.indexOf('<', i);
    const top = stack[stack.length - 1];
    if (top !== undefined && (top.ds || top.prov)) top.text += s.slice(i, lt < 0 ? n : lt);
    if (lt < 0) break;
    i = lt;

    if (s.startsWith('<!--', i)) {
      const end = s.indexOf('-->', i + 4);
      if (end < 0) return fail('unterminated comment in XMP packet');
      i = end + 3;
      continue;
    }
    if (s.startsWith('<![CDATA[', i)) {
      const end = s.indexOf(']]>', i + 9);
      if (end < 0) return fail('unterminated CDATA section in XMP packet');
      // CDATA text is literal: `&` is written as a reference so the later reference decoding returns it unchanged
      if (top !== undefined && (top.ds || top.prov)) {
        // an open reference before the section (`&#x` then `41;` inside it) must not be completed by the section
        top.text = top.text.replace(/&(?=[^;&]*$)/, '&amp;') + s.slice(i + 9, end).replaceAll('&', '&amp;');
      }
      i = end + 3;
      continue;
    }
    if (s.startsWith('<?', i)) {
      const end = s.indexOf('?>', i + 2);
      if (end < 0) return fail('unterminated processing instruction in XMP packet');
      i = end + 2;
      continue;
    }
    if (s.startsWith('<!', i)) return fail('XMP packet has a DOCTYPE, ENTITY or other declaration');
    if (s.charCodeAt(i + 1) === 0x2f) {
      const end = s.indexOf('>', i + 2);
      if (end < 0) return fail('unterminated end tag in XMP packet');
      const endName = s.slice(i + 2, end).trimEnd();
      const f = stack.pop();
      if (f === undefined || f.name !== endName) return fail('stray or mismatched end tag in XMP packet');
      close(f);
      i = end + 1;
      continue;
    }

    // Start tag: name, attributes, then `>` or `/>`.
    let p = i + 1;
    const nameStart = p;
    while (p < n) {
      const c = s.charCodeAt(p);
      if (isWs(c) || c === 0x2f || c === 0x3e) break;
      p++;
    }
    const name = s.slice(nameStart, p);
    if (name === '') return fail('tag with no name in XMP packet');
    const attrs: Array<[string, string]> = [];
    let selfClose = false;
    for (;;) {
      while (p < n && isWs(s.charCodeAt(p))) p++;
      if (p >= n) return fail('unterminated tag in XMP packet');
      const c = s.charCodeAt(p);
      if (c === 0x3e) {
        p++;
        break;
      }
      if (c === 0x2f) {
        if (s.charCodeAt(p + 1) !== 0x3e) return fail('malformed tag in XMP packet');
        selfClose = true;
        p += 2;
        break;
      }
      const aStart = p;
      while (p < n) {
        const d = s.charCodeAt(p);
        if (isWs(d) || d === 0x3d || d === 0x2f || d === 0x3e) break;
        p++;
      }
      if (p === aStart) return fail('malformed attribute in XMP packet');
      const aName = s.slice(aStart, p);
      while (p < n && isWs(s.charCodeAt(p))) p++;
      if (s.charCodeAt(p) !== 0x3d) return fail('attribute without a value in XMP packet');
      p++;
      while (p < n && isWs(s.charCodeAt(p))) p++;
      const q = s.charCodeAt(p);
      if (q !== 0x22 && q !== 0x27) return fail('unquoted attribute value in XMP packet');
      const vEnd = s.indexOf(q === 0x22 ? '"' : "'", p + 1);
      if (vEnd < 0) return fail('unterminated attribute value in XMP packet');
      attrs.push([aName, s.slice(p + 1, vEnd)]);
      p = vEnd + 1;
    }
    i = p;

    const frame: Frame = { name, declared: [], ds: false, list: false, item: false, prov: false, text: '' };
    for (const [aName, raw] of attrs) {
      let prefix: string | undefined;
      if (aName === 'xmlns') prefix = '';
      else if (aName.startsWith('xmlns:')) prefix = aName.slice(6);
      if (prefix === undefined) continue;
      if (aName !== 'xmlns' && prefix === '') return fail('empty prefix name in a namespace declaration');
      let list = bindings.get(prefix);
      if (list === undefined) bindings.set(prefix, (list = []));
      list.push(decodeRefs(raw));
      frame.declared.push(prefix);
    }

    const parent = stack[stack.length - 1];
    if (parent !== undefined && parent.prov) remoteManifest = true;

    const colon = name.indexOf(':');
    const ens = resolve(colon < 0 ? '' : name.slice(0, colon));
    const elocal = colon < 0 ? name : name.slice(colon + 1);
    if (ens === IPTC_NS && elocal === 'DigitalSourceType') frame.ds = true;
    if (ens === DCTERMS_NS && elocal === 'provenance') frame.prov = true;
    if (ens === RDF_NS && parent?.ds && !parent.item && (elocal === 'Bag' || elocal === 'Seq' || elocal === 'Alt')) frame.list = true;
    if (ens === RDF_NS && parent?.list && elocal === 'li') frame.ds = frame.item = true;

    for (const [aName, raw] of attrs) {
      if (aName === 'xmlns' || aName.startsWith('xmlns:')) continue;
      const ac = aName.indexOf(':');
      if (ac < 0) continue;
      const ans = resolve(aName.slice(0, ac));
      const alocal = aName.slice(ac + 1);
      const value = decodeRefs(raw).trim();
      if (value === '') continue;
      if (ans === IPTC_NS && alocal === 'DigitalSourceType') sourceTypes.push(value);
      else if (ans === DCTERMS_NS && alocal === 'provenance') remoteManifest = true;
      else if (ans === RDF_NS && alocal === 'resource') {
        if (frame.ds) sourceTypes.push(value);
        if (frame.prov) remoteManifest = true;
      }
    }

    if (selfClose) {
      close(frame);
    } else {
      if (stack.length >= MAX_ELEMENT_DEPTH) return fail('XMP elements nest too deeply');
      stack.push(frame);
    }
  }
  if (stack.length > 0) return fail('unclosed element at the end of the XMP packet');
  return { ok: true, sourceTypes, remoteManifest };
}
