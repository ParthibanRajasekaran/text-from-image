#!/usr/bin/env node
/** Stop hook: runs the Change safety diff rules over the working tree and blocks the stop once. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { stopResult } from './lib.mjs';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (...args) => execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: dir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
let diffText;
let changedFiles;
try {
  const base = git('merge-base', 'HEAD', 'origin/main').trim();
  diffText = git('diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', base);
  const tracked = git('diff', '--name-only', '--no-renames', '--diff-filter=ACMR', base).split('\n');
  const untracked = git('ls-files', '--others', '--exclude-standard').split('\n');
  changedFiles = [...new Set([...tracked, ...untracked].filter(Boolean))];
} catch {
  process.exit(0); // no git or no base ref: CI is the gate
}
const { code, message } = stopResult({ diffText, changedFiles, stopHookActive: input.stop_hook_active === true });
if (message) process.stderr.write(message + '\n');
process.exit(code);
