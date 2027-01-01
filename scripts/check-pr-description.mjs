#!/usr/bin/env node
/**
 * Checks the pull request description and scope against the files changed (see scripts/guards/pr-rules.mjs).
 * Usage: node scripts/check-pr-description.mjs <base-sha> [head-ref]
 * Environment: PR_BODY, PR_AUTHOR, ALLOW_RULES (comma separated rule ids approved by a maintainer label).
 * The description is untrusted text: it is read from the environment and never run or interpolated.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import process from 'node:process';
import { checkPullRequest, declaredScopes, impliedScopes, summarise } from './guards/pr-rules.mjs';

const [base, head = 'HEAD'] = process.argv.slice(2);
if (!base) {
  process.stderr.write('Usage: check-pr-description.mjs <base-sha> [head-ref]\n');
  process.exit(2);
}
const files = execFileSync('git', ['-c', 'core.quotepath=off', 'diff', '--name-only', '--no-renames', `${base}...${head}`], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
const body = process.env.PR_BODY ?? '';
const allow = new Set((process.env.ALLOW_RULES ?? '').split(',').map((s) => s.trim()).filter(Boolean));
const summary = summarise({ declared: declaredScopes(body), implied: impliedScopes(files) });
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
const violations = checkPullRequest({ body, files, author: process.env.PR_AUTHOR ?? '', allow });
if (violations.length) {
  process.stderr.write(`This pull request description needs attention (${violations.length}):\n`);
  for (const v of violations) process.stderr.write(`  [${v.rule}] ${v.message}\n`);
  process.stderr.write('Fill in the template, or a maintainer adds the label "allow:<rule>".\n');
  process.exit(1);
}
process.stdout.write(summary + 'The description and scope match the files changed.\n');
