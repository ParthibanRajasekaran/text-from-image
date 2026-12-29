# Design

## Decisions

1. **Validate in `recognize`, not only in the CLI.** The corrupt-image crash comes from the OCR worker throwing on a later tick, so it can escape any try/catch. `recognize` first decodes the bytes with the existing pure-JS `decodeImage` (PNG and JPEG), which throws catchable errors for empty, truncated or unsupported input, and gets the image size for region handling. Every entry point (library, Playwright, Cypress task, CLI, MCP) then gets the same protection. The cost is one extra decode per call, measured in tens of milliseconds for a screenshot.
2. **Safety net for the worker.** `createWorker` gets an `errorHandler` that stores the error and rejects the pending call, so an engine fault that decoding did not predict still becomes a rejected promise.
3. **Reuse the provenance loader.** `loadFile` already opens with `O_NONBLOCK`, requires a regular file and caps the size, and `loadBase64` already validates. The CLI and MCP `loadImage` call them and turn a `tool_error` or `too_large` into a normal `RenderCheck:` error. `DATA_URI` is widened to allow media type parameters before `;base64,`; this also fixes the same case for provenance.
4. **Validation is in the library.** `verifyText` and `recognize` validate option ranges and throw, so the CLI, the matchers and MCP agree. The CLI maps a thrown `RenderCheck:` error to exit code 2. The MCP schema already validates ranges and stays as is.
5. **Absence semantics.** `VerifyReport` gains `found: boolean` (true when OCR found the text, before confidence, contrast and DOM checks). The negative matcher passes when `found` is false. The screenshot inside the matcher gets its own timeout so a hidden element returns "not found" instead of waiting for the test timeout.
6. **Pipe truncation.** Replace `process.exit(code)` after `stdout.write` with `process.exitCode = code` and let the event loop drain; where something keeps the loop alive (the OCR worker), terminate it first.
7. **Exit-code contract.** `verify` and `read`: 0 pass, 1 assertion failed, 2 any error. The README states it.

## Risks

- Extra decode adds time to every call. Mitigation: measure before and after on the 520x110 fixture and a 1440x900 screenshot; both stay far below OCR time.
- Rejecting formats the engine could read (for example GIF). Mitigation: the README already says PNG and JPEG, and the error names them.
- Changing `.not` can turn a currently passing suite red where it relied on the false green. That is the intent; the changelog says so under Fixed.
