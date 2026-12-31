# Design

## Decisions

1. **Read the size from the header.** A PNG states its size in the IHDR chunk, at a fixed offset. A JPEG states it in the first start-of-frame marker, found by walking the marker segments. Both are a few bytes, so the check costs nothing and happens before any decoder allocates.
2. **One limit: 100 million pixels.** That is 400 MB of RGBA, already generous for a screenshot (a 8K display is 33 million). The same figure is `jpeg-js`'s own default, so the two formats agree.
3. **Check in `decodeImage`.** It is the one place both OCR and contrast analysis decode, so the CLI, the MCP tools, the matchers and the library all get the guard.
4. **Make the error handler total.** The handler turns any value into text with `String(e)` when it has no `message`, and the exit code is 2 on every path.

## Risks

- A legitimate image over the limit is refused. Mitigation: the message says the size and the limit; a screenshot that large would not be read reliably by the OCR engine anyway.
