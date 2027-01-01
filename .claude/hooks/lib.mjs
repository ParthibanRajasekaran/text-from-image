/**
 * Logic of the committed Claude Code hooks, as pure functions so it can be tested. The protected
 * paths and the diff rules are the ones the CI check "Change safety" uses.
 */
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { PROTECTED_PATHS, checkDiff } from '../../scripts/guards/diff-rules.mjs';

/** A message when `filePath` is a protected path inside `projectDir`, otherwise undefined. */
export function editBlock(filePath, projectDir) {
  if (!filePath) return undefined;
  const abs = isAbsolute(filePath) ? filePath : resolve(projectDir, filePath);
  const rel = relative(projectDir, abs).split(sep).join('/');
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return undefined;
  if (!PROTECTED_PATHS.some((p) => p.test(rel))) return undefined;
  return `${rel} is a protected path (workflows, guard scripts and tests, pinned public API, verdict rules, agent rules). A maintainer starts the session with RENDERCHECK_MAINTAINER=1 to edit it; otherwise leave it as it is and say in your answer what you would change and why.`;
}

/** The CI diff rules over the working tree. The protected-path rule is left to CI and labels. */
export function stopFindings({ diffText, changedFiles }) {
  return checkDiff(diffText ?? '', { changedFiles: changedFiles ?? [] });
}

/** Exit code and message for the Stop hook. Blocks once: a second stop in the same turn is allowed. */
export function stopResult({ diffText, changedFiles, stopHookActive }) {
  if (stopHookActive || diffText === undefined || changedFiles === undefined) return { code: 0, message: '' };
  const found = stopFindings({ diffText, changedFiles });
  if (!found.length) return { code: 0, message: '' };
  const lines = found.map((v) => `  [${v.rule}] ${v.file}: ${v.message}`);
  return {
    code: 2,
    message: `The Change safety check would fail on this work (${found.length}):\n${lines.join('\n')}\nFix these, or say why they are intended so a maintainer can approve with the label "allow:<rule>".`,
  };
}
