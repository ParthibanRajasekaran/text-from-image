# rendercheck v0.8.0

Package: `@rendercheck/sdk`. Released 2026-12-26.
This release adds a provenance comparison: it reports whether an original image's AI claim in metadata is still present in a processed copy. `provenance`, `check_provenance`, `verify` and `read` are unchanged.

## Added

- **Command line.** `rendercheck provenance diff <original> <processed>` compares two files, or two folders paired by relative path. The headline is one of `survived`, `changed`, `lost` or `nothing_to_preserve`, followed by every signal listed as kept, changed, lost or added. `--json` prints one JSON object (`report_type: provenance_comparison`, or `provenance_folder_comparison` for folders).
- **Gates.** Exit 0 means a report was produced and 2 means an unusable input or a tool error. `--fail-on lost` or `--fail-on changed` exits 1 when a pair meets the gate (`changed` also fires on `lost`). Unusable pairs in folder mode never trip a gate and are named on standard error.
- **MCP tool.** `compare_provenance` is the fourth tool of `rendercheck mcp`. It takes one original and one processed image, each by path or base64. An unusable side ends the call with an error that names the side.
- **Library export.** `compareReports` is available from `@rendercheck/sdk/provenance`.

## Limits

- Metadata only. No pixel analysis, no signature validation.
- `nothing_to_preserve` means the original made no AI claim. It says nothing about how either image was made.
- A `lost` headline can also come from metadata that could not be read; each report carries warnings for incomplete scans and unreadable signals, including per pair in folder mode.
- Folder mode pairs files by exact relative path and reads only `.png`, `.jpg` and `.jpeg` regular files, never following symbolic links. Limits: 10,000 image files and 32 directory levels per side.
- Offline and bounded by the same limits as the reader.

## Install

```
npx @rendercheck/sdk provenance diff original.png processed.png
```

## Notes

- The usage log records the headline or pair count and the duration, never a path or metadata text.
- This is a developer beta.
