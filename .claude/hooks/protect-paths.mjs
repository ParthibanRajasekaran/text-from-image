#!/usr/bin/env node
/** PreToolUse hook: refuses an edit to a protected path unless RENDERCHECK_MAINTAINER=1. */
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { editBlock } from './lib.mjs';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
if (process.env.RENDERCHECK_MAINTAINER === '1') process.exit(0);
const target = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path;
const message = editBlock(target, process.env.CLAUDE_PROJECT_DIR || process.cwd());
if (message) {
  process.stderr.write(message + '\n');
  process.exit(2);
}
process.exit(0);
