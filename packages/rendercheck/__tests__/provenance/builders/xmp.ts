/** Builds XMP packets, as text, with the source type written in the form the fixture needs. */

export const IPTC_NS = 'http://iptc.org/std/Iptc4xmpExt/2008-02-29/';
export const IPTC_TERMS = 'http://cv.iptc.org/newscodes/digitalsourcetype/';
export const iptc = (term: string): string => IPTC_TERMS + term;

export interface XmpOptions {
  /** The source type value. Leave out for a packet with no source type. */
  value?: string;
  form?: 'attribute' | 'element' | 'resource';
  /** The prefix bound to the IPTC namespace. */
  prefix?: string;
  /** A remote manifest address, written as dcterms:provenance. */
  provenanceRef?: string;
  /** Text placed before the x:xmpmeta element, such as a DOCTYPE. */
  prolog?: string;
  /** Raw XML placed inside the Description element, after the other children. */
  extraChildren?: string;
  title?: string;
}

export function xmpPacket(o: XmpOptions = {}): string {
  const prefix = o.prefix ?? 'Iptc4xmpExt';
  const form = o.form ?? 'attribute';
  const attributes: string[] = [];
  const children: string[] = [`<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${o.title ?? 'Test image'}</rdf:li></rdf:Alt></dc:title>`];
  if (o.value !== undefined) {
    if (form === 'attribute') attributes.push(`${prefix}:DigitalSourceType="${o.value}"`);
    else if (form === 'element') children.push(`<${prefix}:DigitalSourceType>${o.value}</${prefix}:DigitalSourceType>`);
    else children.push(`<${prefix}:DigitalSourceType rdf:resource="${o.value}"/>`);
  }
  if (o.provenanceRef !== undefined) attributes.push(`dcterms:provenance="${o.provenanceRef}"`);
  if (o.extraChildren) children.push(o.extraChildren);
  return (
    `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n${o.prolog ?? ''}` +
    `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
    `<rdf:Description rdf:about="" xmlns:${prefix}="${IPTC_NS}" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"` +
    `${attributes.length ? ' ' + attributes.join(' ') : ''}>${children.join('')}</rdf:Description></rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>`
  );
}
