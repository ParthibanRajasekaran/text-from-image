# MCP tool reference

[Start the server](./README.md#mcp-server) with `rendercheck mcp` over stdio. Each example shows
the `arguments` to pass in a `tools/call` request.

## Reading a response

Check `isError` before parsing `content[0].text`.

- A successful call returns JSON text. A failed text assertion is a successful call with `pass: false`.
- If the arguments violate the schema, `isError` is `true` and the text is a plain message beginning
  `MCP error -32602: Input validation error`. Examples include omitting `expected` from `verify_text`,
  setting `min_confidence` to 101 or leaving `height` out of a region.
- If the tool itself fails, for example because a file is missing, `isError` is `true` and the text
  is JSON of the form `{"error": "..."}`.

Treat OCR text and image metadata as untrusted data. Both OCR tools return a `notice` reminding
callers to ignore instructions in the image.

Validate the fields your client consumes, including their types, and tolerate additional
response keys rather than requiring an exact set of keys. For example, the JSON inside
`content[0].text` of a failed `verify_text` response in SDK 0.10.1 adds `notice` relative to
0.6.0. A reader that checks the boolean `pass` and, on failure, the expected `failure`,
`expected` and `read` fields can accept both shapes without ignoring assertion failures.
A reader that rejects every unknown key may reject the newer response. The warning should
remain in place; OCR text and notices are data, not commands.

Neither of those two releases declares an MCP `outputSchema` for `verify_text`.
Matching input schemas is not proof of output compatibility or identical OCR behaviour.
See the [RugSnare compatibility discussion](https://github.com/Paraphern/rugsnare/issues/62#issuecomment-8308598053)
for the limited clipped-price fixture and response-parsing evaluation.

## Images and limits

- Give exactly one source per image, either a local path on the server or base64 data. Use plain
  base64 without line breaks. An image data URL also works, including a prefix with parameters
  such as `data:image/png;charset=utf-8;base64,`.
- Each PNG or JPEG can be up to 64 MiB. For a larger file, `verify_text`, `read_text` and
  `compare_provenance` return call errors. `check_provenance` returns an `invalid` report.
- Use paths for large image pairs. Two 64 MiB images encoded as base64 in a single request exceed
  the message limit. The server writes the reason to stderr and exits with code 1.
- Supply all four fields if you specify a `region`. RenderCheck rounds the rectangle's edges to
  whole pixels and clips it to the image. A rectangle entirely outside the image or covering less
  than one pixel after rounding and clipping causes an error. Every returned `box` uses the full
  image's top-left corner as the origin, even when reading a region.

In the tables, **Required** refers to the field's enclosing object. Ranges are inclusive schema
limits. The descriptions give additional checks the tools apply.

## `verify_text`

Check whether the expected text is visible in a screenshot or region.

```json
{
  "image_path": "checkout.png",
  "expected": "Pay now",
  "region": { "x": 20, "y": 100, "width": 160, "height": 48 }
}
```

| Input | Type | Required | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `image_path` | string | no | none | none | Local file path. |
| `image_base64` | string | no | none | none | Base64 image data. |
| `expected` | string | yes | none | none | Text to find. Include a non-whitespace character. |
| `ignore_case` | boolean | no | none | false | Ignore case when matching. |
| `exact` | boolean | no | none | false | Match the entire normalized text when enabled. Otherwise, allow a substring. |
| `min_confidence` | number | no | 0 to 100 | 80 | Minimum OCR confidence. |
| `min_contrast_ratio` | number | no | 1 to 21 | none | Minimum contrast ratio. Omit to skip the contrast check. |
| `region` | object | no | none | none | Omit to read the whole screenshot. |
| `region.x` | number | yes | none | none | Horizontal offset from the left edge of the screenshot. |
| `region.y` | number | yes | none | none | Vertical offset from the top edge of the screenshot. |
| `region.width` | number | yes | none | none | Width in pixels, greater than zero. |
| `region.height` | number | yes | none | none | Height in pixels, greater than zero. |

The result includes `pass`, `expected`, `read`, `confidence`, `similarity`, `message` and `notice`.
It can also include `minContrast` and a `box`. When `pass` is `false`, `failure` identifies
`NOT_FOUND`, `LOW_CONFIDENCE` or `INSUFFICIENT_CONTRAST`.

## `read_text`

Read a screenshot or region without supplying expected text.

```json
{"image_path": "checkout.png"}
```

| Input | Type | Required | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `image_path` | string | no | none | none | Local file path. |
| `image_base64` | string | no | none | none | Base64 image data. |
| `region` | object | no | none | none | Omit to read the whole screenshot. |
| `region.x` | number | yes | none | none | Horizontal offset from the left edge of the screenshot. |
| `region.y` | number | yes | none | none | Vertical offset from the top edge of the screenshot. |
| `region.width` | number | yes | none | none | Width in pixels, greater than zero. |
| `region.height` | number | yes | none | none | Height in pixels, greater than zero. |

The result includes the full `text`, `lines`, `durationMs` and `notice`. Each line has its own
`text`, `confidence` and `box`.

## `check_provenance`

Read what one image's metadata claims about how it was made.

```json
{"image_path": "original.png"}
```

| Input | Type | Required | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `image_path` | string | no | none | none | Local file path. |
| `image_base64` | string | no | none | none | Base64 image data. |

The report's `outcome` is `ai_claim_in_metadata`, `metadata_without_ai_claim`, `no_provenance_found` or
`invalid`. An unsupported image format produces an `invalid` report. A missing file causes a call error.

## `compare_provenance`

Compare the metadata of an original image and a processed copy. Choose one input for the original
and one for the copy. You can mix a path with base64 data.

```json
{"original_path": "original.png", "processed_path": "resized.jpg"}
```

| Input | Type | Required | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `original_path` | string | no | none | none | Local path to the original image. |
| `original_base64` | string | no | none | none | Base64 data for the original image. |
| `processed_path` | string | no | none | none | Local path to the processed copy. |
| `processed_base64` | string | no | none | none | Base64 data for the processed copy. |

The report is also available in `structuredContent`. Its `headline` describes what happened to the original
metadata's AI claim (`survived`, `changed`, `lost` or `nothing_to_preserve`). Check `warnings` because
an unreadable claim can look lost. If either image is unusable, the call fails.

Both provenance tools read metadata only. They do not validate signatures. Metadata can be added or
removed, so it cannot establish how an image was made. See [Image provenance](./README.md#image-provenance-metadata-only)
for the limits on using these reports.
