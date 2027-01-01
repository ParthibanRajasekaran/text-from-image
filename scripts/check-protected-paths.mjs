#!/usr/bin/env node
/**
 * Fails when a pull request changes a protected path without the label "maintainer-approved".
 * Usage: node scripts/check-protected-paths.mjs <base-sha> [head-ref]   (labels in PR_LABELS, comma separated)
 */
import { execFileSync } from 'node:child_process';
import { checkProtectedPaths } from './guards/diff-rules.mjs';

const [base, head = 'HEAD'] = process.argv.slice(2);
if (!base) {
  console.error('Usage: check-protected-paths.mjs <base-sha> [head-ref]');
  process.exit(2);
}
const files = execFileSync('git', ['diff', '--name-only', '--no-renames', `${base}...${head}`], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
const labels = (process.env.PR_LABELS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const violations = checkProtectedPaths(files, labels);
if (violations.length) {
  console.error('This change touches protected paths:');
  for (const v of violations) console.error(`  ${v.file}`);
  console.error('A maintainer reviews these files and adds the label "maintainer-approved".');
  process.exit(1);
}
console.log('No protected paths changed.');
