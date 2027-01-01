#!/usr/bin/env node
/**
 * Fails a change that weakens the safety net (see scripts/guards/diff-rules.mjs).
 * Usage: node scripts/check-diff-guards.mjs <base-sha> [head-ref]
 * A maintainer approves an exception by putting the rule id in ALLOW_RULES (comma separated),
 * which the workflow fills from a label named "allow:<rule>".
 */
import { execFileSync } from 'node:child_process';
import { checkDiff } from './guards/diff-rules.mjs';

const BASELINE = 'packages/rendercheck/api.baseline.json';

const [base, head = 'HEAD'] = process.argv.slice(2);
if (!base) {
  console.error('Usage: check-diff-guards.mjs <base-sha> [head-ref]');
  process.exit(2);
}
const diff = execFileSync('git', ['-c', 'core.quotepath=off', 'diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', `${base}...${head}`], {
  encoding: 'utf8',
  maxBuffer: 256 * 1024 * 1024,
});
const allow = new Set((process.env.ALLOW_RULES ?? '').split(',').map((s) => s.trim()).filter(Boolean));
const git = (...args) => execFileSync('git', ['-c', 'core.quotepath=off', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const changedFiles = git('diff', '--name-only', '--no-renames', '--diff-filter=ACMR', `${base}...${head}`).split('\n').filter(Boolean);
let baseline;
if (changedFiles.includes(BASELINE)) {
  const show = (ref) => { try { return JSON.parse(git('show', `${ref}:${BASELINE}`)); } catch { return {}; } };
  baseline = { before: show(git('merge-base', base, head).trim()), after: show(head) };
}
const violations = checkDiff(diff, { allow, baseline, changedFiles });
if (violations.length) {
  console.error(`This change weakens the safety net (${violations.length}):`);
  for (const v of violations) console.error(`  [${v.rule}] ${v.file}: ${v.message}`);
  console.error('If this is intended, a maintainer adds the label "allow:<rule>" to the pull request.');
  process.exit(1);
}
console.log('No weakened tests, floors or lint rules in this change.');
