/**
 * The `compare_provenance` tool: its description (built from the shared constants) and the function
 * that turns two inputs into a comparison report. Call failures throw, and so does an unusable side:
 * a comparison needs two readable images, so a result is either a real report or a failed call.
 */
import { checkProvenance, compareReports, loadBase64, loadFile, NOTICE, PROHIBITED_USES, reportForTooLarge } from '../provenance';
import type { ComparisonReport, LoadResult, ProvenanceReport } from '../provenance';

export const COMPARE_PROVENANCE_DESCRIPTION = [
  'Compare the provenance metadata of an original PNG or JPEG image with a processed copy of it, and report whether the AI claim made in the original metadata is still made by the processed file.',
  'This tool compares metadata only and does not analyse pixels.',
  'It does not validate signatures: a C2PA manifest is listed as present, never checked.',
  'The headline is one of survived, changed, lost or nothing_to_preserve, and the signals list shows each signal as kept, changed, lost or added. Every headline is about metadata and says nothing about how either image was made.',
  'lost means the processed file carries no AI claim; metadata is often dropped when images are resized or re-encoded, so lost is not evidence about how either image was made. Check the warnings field, because a claim that could not be read can look like a lost one.',
  'nothing_to_preserve means the original made no AI claim in its metadata. It is not a statement that either image was made by a person, and it is not a statement about who or what made either image.',
  'If either image is unusable (for example an empty file, a file that is not a PNG or JPEG, or a file over the size limit), the call ends with an error and no comparison report is returned. The error names the side, original or processed.',
  NOTICE,
  PROHIBITED_USES,
  'For each side give exactly one of the two forms: original_path or original_base64, and processed_path or processed_base64. Any mix is accepted. Directories are not accepted.',
].join(' ');

export interface CompareInput {
  original_path?: string;
  original_base64?: string;
  processed_path?: string;
  processed_base64?: string;
}

type Side = 'original' | 'processed';

function reportOf(side: Side, filePath: string | undefined, base64: string | undefined): ProvenanceReport {
  const hasPath = filePath !== undefined;
  const loaded: LoadResult = hasPath ? loadFile(filePath as string) : loadBase64(base64 as string);
  if (loaded.kind === 'tool_error') throw new Error(`The ${side} image was refused: ${loaded.message}`);
  if (loaded.kind === 'too_large') return reportForTooLarge(loaded.size);
  return checkProvenance(loaded.bytes);
}

/** Throws an Error for a failed call (bad arguments, refused input, unreadable file, unusable side). */
export function runCompareProvenance(input: CompareInput): ComparisonReport {
  // Both sides are checked before any file is read, so a mistake on the second side costs no reading.
  for (const side of ['original', 'processed'] as const) {
    const hasPath = input[`${side}_path`] !== undefined;
    const hasBase64 = input[`${side}_base64`] !== undefined;
    if (hasPath === hasBase64) {
      throw new Error(
        hasPath
          ? `Give only one of ${side}_path or ${side}_base64, not both.`
          : `Give one of ${side}_path or ${side}_base64 for the ${side} image.`
      );
    }
  }
  const original = reportOf('original', input.original_path, input.original_base64);
  const processed = reportOf('processed', input.processed_path, input.processed_base64);
  const result = compareReports(original, processed);
  if ('ok' in result) throw new Error(`The ${result.side} image is unusable: ${result.reason}`);
  return result;
}
