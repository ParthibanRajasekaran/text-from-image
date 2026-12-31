/**
 * Turns anything a command can throw or reject into one line of text. A rejection does not have to
 * be an `Error` (the OCR engine rejects with plain values), and the handler that prints it must not
 * throw itself, or the process would end with an unhandled exception and a wrong exit code.
 */
export function cliErrorMessage(e: unknown): string {
  let raw: string;
  if (e instanceof Error) raw = e.message;
  else if (typeof e === 'string') raw = e;
  else if (e && typeof (e as { message?: unknown }).message === 'string') raw = (e as { message: string }).message;
  else {
    try {
      raw = JSON.stringify(e) ?? String(e);
    } catch {
      raw = String(e);
    }
  }
  // library errors carry their own `RenderCheck:` prefix; the command line adds one prefix, not two
  return raw.replace(/^RenderCheck:\s*/, '').trim() || 'unexpected error';
}
