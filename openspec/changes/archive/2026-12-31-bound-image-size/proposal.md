# Proposal

## Why

An adversarial review of the site refresh found that a 2.6 MB PNG which declares 30000 by 30000 pixels (well under the 64 MiB file limit) makes `rendercheck read` and `verify` run out of memory while decoding. The error then reaches the command line's own rejection handler as something that is not an `Error`, the handler itself throws, and the process exits with code 1, the "assertion failed" code. The file limit bounds bytes, not pixels, and the exit-code contract says an error is exit 2.

## What Changes

- An image is rejected before decoding when its declared size is more than 100 million pixels, with a message that gives the size and the limit.
- The command line's error handler copes with a rejection that is not an `Error`, so every error path ends in exit code 2.

Out of scope: lowering the file size limit, resizing large images, and the provenance reader (which does not decode pixels).

## Capabilities

### New Capabilities

### Modified Capabilities
- `core-verification`: image dimensions are bounded, and every failure of the command line is exit code 2.

## Impact

- `packages/rendercheck/src/core/image.ts`, `src/core/ocr.ts`, `src/cli/index.ts`; tests `__tests__/core-verification-size.spec.ts`; changelog.
