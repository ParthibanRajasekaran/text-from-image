/** Task 2.5: JPEG structure and hostile XMP fixtures. */
import { appendAfterEnd, baseJpeg, exifSegment, insertAfterApp0, listSegments, mpfSegment, xmpSegment } from '../builders/jpeg';
import { iptc, xmpPacket } from '../builders/xmp';
import { a1111Parameters } from '../builders/generators';
import { ascii } from '../builders/bytes';
import type { Fixture } from './types';

const term = iptc('trainedAlgorithmicMedia');
const withSegments = (segments: Uint8Array[]): Uint8Array => insertAfterApp0(baseJpeg(), segments);
const unreadableXmp = { outcome: 'no_provenance_found', unreadableSignals: ['xmp'] } as const;

export function jpegFixtures(): Fixture[] {
  const xmp = (name: string, packet: string, expected: Fixture['expected']): Fixture => ({ name, fileName: `${name}.jpg`, bytes: withSegments([xmpSegment(packet)]), expected });

  // Cut inside the segment that follows the XMP segment, so its declared length runs past the end.
  const truncatedSource = withSegments([xmpSegment(xmpPacket({ value: iptc('digitalCapture') }))]);
  const afterXmp = listSegments(truncatedSource).segments.filter((s) => s.marker === 0xe1)[0];
  const next = listSegments(truncatedSource).segments.find((s) => s.offset > afterXmp.offset)!;

  return [
    xmp('xmp-comment', xmpPacket({ extraChildren: `<!-- <Iptc4xmpExt:DigitalSourceType>${term}</Iptc4xmpExt:DigitalSourceType> -->` }), { outcome: 'no_provenance_found' }),
    xmp('xmp-cdata', xmpPacket({ extraChildren: `<dc:description><![CDATA[<Iptc4xmpExt:DigitalSourceType>${term}</Iptc4xmpExt:DigitalSourceType>]]></dc:description>` }), { outcome: 'no_provenance_found' }),
    xmp('xmp-doctype', xmpPacket({ prolog: '<!DOCTYPE x:xmpmeta SYSTEM "about:legacy-compat">\n' }), { ...unreadableXmp }),
    xmp('xmp-entity', xmpPacket({ prolog: '<!DOCTYPE x:xmpmeta [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>\n', title: '&b;' }), { ...unreadableXmp }),
    {
      name: 'xmp-two-packets',
      fileName: 'xmp-two-packets.jpg',
      bytes: withSegments([xmpSegment(xmpPacket({ value: iptc('digitalCapture') })), xmpSegment(xmpPacket({ value: term }))]),
      expected: { outcome: 'ai_claim_in_metadata', signalCount: 2, claims: [{ type: 'xmp', strength: 'unsigned', kind: 'generated' }] },
    },
    { name: 'jpeg-mpf', fileName: 'jpeg-mpf.jpg', bytes: withSegments([mpfSegment()]), expected: { outcome: 'no_provenance_found', warnings: ['embedded_image_not_scanned'] } },
    { name: 'jpeg-exif-only', fileName: 'jpeg-exif-only.jpg', bytes: withSegments([exifSegment(a1111Parameters())]), expected: { outcome: 'no_provenance_found' } },
    {
      name: 'jpeg-after-eoi',
      fileName: 'jpeg-after-eoi.jpg',
      bytes: appendAfterEnd(baseJpeg(), ascii('trailing bytes after the end marker')),
      expected: { outcome: 'no_provenance_found', warnings: ['trailing_data'] },
    },
    {
      name: 'jpeg-truncated-mid-segment',
      fileName: 'jpeg-truncated-mid-segment.jpg',
      bytes: truncatedSource.slice(0, next.offset + 6),
      expected: { outcome: 'metadata_without_ai_claim', warnings: ['scan_incomplete'] },
    },
  ];
}
