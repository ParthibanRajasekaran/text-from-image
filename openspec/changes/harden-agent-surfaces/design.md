# Design

## Decisions

1. **init: find our block by its nearest markers.** A regular expression matches a start marker followed by the shortest run that contains no other start marker and then an end marker. A stray start marker earlier in the file is therefore never part of the match, and the user's text after it is kept. No match appends a new block. Running twice finds the block it wrote and replaces it with identical text.
2. **init: one rule for JSON.** If the server list key exists and is not a plain object, skip and say so. Never spread a non-object.
3. **MCP: raise the transport buffer to the documented file limit plus headroom** (`MAX_BASE64_CHARS` plus 1 MiB), set the transport error handler to write the reason to standard error, and set a non-zero exit code when the transport closes after an error. The SDK already closes quietly on an oversize line; the fix is to make it loud.
4. **Untrusted notice in the MCP result only.** The CLI prints text for a person; the MCP result is read by an agent. The notice is additive.
5. **Bounded diff.** Trim the common prefix and suffix first (cheap, and most real mismatches differ in a few characters). If the remaining table would exceed four million cells, return a block replacement for the middle and mark the result approximate. The verdict is decided before the diff, so it cannot change.
6. **Prefix.** Strip a leading `RenderCheck:` from the message in the CLI error handler. The library keeps its prefix, which MCP error results and logs rely on.
7. **Site colours.** Swap fixed white for `text-foreground` and `hover:bg-foreground/5`, and for the step number the foreground that pairs with the primary fill.

## Risks

- A larger MCP buffer lets a client send very large messages. The file limit already caps what is decoded, and oversize files are rejected after one length check, so the cost is the buffer itself, bounded by the documented limit.
- The approximate diff reads less well on huge texts. It only applies where the exact diff took tens of seconds.
