/**
 * Every numeric limit of the provenance reader, in one place. The values come from the
 * "Documented limits" requirement of the ai-image-provenance spec. Parsers take a step budget
 * built from these numbers, so hostile files end in a bounded amount of work.
 */

const MIB = 1024 * 1024;

/** Largest file the reader will look at. Larger files are reported as invalid without being read. */
export const MAX_FILE_BYTES = 64 * MIB;

/** Largest base64 string accepted for a file of MAX_FILE_BYTES (4 characters per 3 bytes, rounded up). */
export const MAX_BASE64_CHARS = Math.ceil(MAX_FILE_BYTES / 3) * 4;

/** Largest value of one PNG text chunk, after inflating when it is compressed. */
export const MAX_TEXT_VALUE_BYTES = 1 * MIB;

/** Largest XMP packet. */
export const MAX_XMP_PACKET_BYTES = 1 * MIB;

/** Largest C2PA manifest store, after reassembling JPEG fragments. */
export const MAX_MANIFEST_BYTES = 1 * MIB;

/** Most chunks or segments looked at in one file, counting every chunk. */
export const MAX_CHUNKS = 10_000;

/** Deepest nesting of JUMBF boxes. */
export const MAX_BOX_DEPTH = 16;

/** Deepest nesting of decoded CBOR data. */
export const MAX_DATA_DEPTH = 32;

/** Most characters (Unicode code points) of one untrusted metadata value in a report. */
export const MAX_UNTRUSTED_VALUE_CHARS = 512;

/** Most characters (Unicode code points) of untrusted metadata text in one report. */
export const MAX_UNTRUSTED_TOTAL_CHARS = 4096;

/** Most bytes of compressed text inflated across one whole file. Uncompressed values are bounded by the file size. */
export const MAX_INFLATED_TOTAL_BYTES = 32 * MIB;

/** Most signals listed in one report. Every signal read still counts towards the outcome. */
export const MAX_SIGNALS_LISTED = 1000;

/** Most unreadable signals listed one by one; any further ones are folded into one aggregate entry. */
export const MAX_UNREADABLE_LISTED = 100;
