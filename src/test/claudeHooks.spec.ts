import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { editBlock, stopFindings, stopResult } from '../../.claude/hooks/lib.mjs';

const root = join(__dirname, '..', '..');
const hook = (name: string, input: unknown, env: Record<string, string> = {}) =>
  spawnSync('node', [join(root, '.claude', 'hooks', name)], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', CLAUDE_PROJECT_DIR: root, ...env },
    cwd: root,
  });
const edit = (file_path: string) => ({ tool_name: 'Edit', tool_input: { file_path } });

describe('change-safety-gates: Claude Code hooks', () => {
  it('change-safety-gates: Protected edit refused', () => {
    const r = hook('protect-paths.mjs', edit(join(root, '.github/workflows/quality.yml')));
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('.github/workflows/quality.yml');
    expect(r.stderr).toContain('RENDERCHECK_MAINTAINER');
    expect(hook('protect-paths.mjs', edit('AGENTS.md')).status).toBe(2);
    expect(hook('protect-paths.mjs', { tool_name: 'Write', tool_input: { file_path: join(root, 'packages/rendercheck/api.baseline.json') } }).status).toBe(2);
    expect(hook('protect-paths.mjs', { tool_name: 'NotebookEdit', tool_input: { notebook_path: join(root, 'scripts/guards/diff-rules.mjs') } }).status).toBe(2);
  });

  it('change-safety-gates: Maintainer edit allowed', () => {
    expect(hook('protect-paths.mjs', edit(join(root, '.github/workflows/quality.yml')), { RENDERCHECK_MAINTAINER: '1' }).status).toBe(0);
    expect(hook('protect-paths.mjs', edit(join(root, '.github/workflows/quality.yml')), { RENDERCHECK_MAINTAINER: '0' }).status).toBe(2);
  });

  it('change-safety-gates: Ordinary edit allowed', () => {
    expect(hook('protect-paths.mjs', edit(join(root, 'packages/rendercheck/src/core/text.ts'))).status).toBe(0);
    expect(hook('protect-paths.mjs', edit('/tmp/elsewhere/.github/workflows/x.yml')).status).toBe(0);
    expect(hook('protect-paths.mjs', { tool_name: 'Bash', tool_input: { command: 'ls' } }).status).toBe(0);
    expect(hook('protect-paths.mjs', {}).status).toBe(0);
    expect(editBlock('pages/Home.tsx', root)).toBeUndefined();
    expect(editBlock('.github/CODEOWNERS', root)).toContain('.github/CODEOWNERS');
  });

  it('change-safety-gates: Findings block the stop once', () => {
    const diffText = ['diff --git a/src/test/x.spec.ts b/src/test/x.spec.ts', '--- a/src/test/x.spec.ts', '+++ b/src/test/x.spec.ts', '@@ -0,0 +1 @@', '+it' + '.sk' + "ip('x', () => {});", ''].join('\n');
    const found = stopFindings({ diffText, changedFiles: ['src/test/x.spec.ts'] });
    expect(found.map((v: { rule: string }) => v.rule)).toEqual(['no-skipped-tests']);
    const first = stopResult({ diffText, changedFiles: ['src/test/x.spec.ts'], stopHookActive: false });
    expect(first.code).toBe(2);
    expect(first.message).toContain('no-skipped-tests');
    expect(stopResult({ diffText, changedFiles: ['src/test/x.spec.ts'], stopHookActive: true })).toEqual({ code: 0, message: '' });
    expect(stopResult({ diffText: '', changedFiles: [], stopHookActive: false })).toEqual({ code: 0, message: '' });
    expect(stopFindings({ diffText: '', changedFiles: ['packages/rendercheck/src/core/text.ts'] }).map((v: { rule: string }) => v.rule)).toEqual(['no-changelog', 'no-spec-change']);
    // the protected-path rule is for CI and labels, so the stop hook does not report it
    expect(stopFindings({ diffText: '', changedFiles: ['.github/workflows/a.yml'] })).toEqual([]);
  });

  it('change-safety-gates: No base, no block', () => {
    expect(stopResult({ diffText: undefined, changedFiles: undefined, stopHookActive: false })).toEqual({ code: 0, message: '' });
    const r = hook('stop-check.mjs', { stop_hook_active: false }, { CLAUDE_PROJECT_DIR: '/nonexistent-dir-for-test' });
    expect(r.status).toBe(0);
  });

  it('settings wire both hooks to the scripts', () => {
    const s = JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8'));
    expect(s.hooks.PreToolUse[0].matcher).toBe('Edit|Write|MultiEdit|NotebookEdit');
    expect(s.hooks.PreToolUse[0].hooks[0].command).toContain('.claude/hooks/protect-paths.mjs');
    expect(s.hooks.Stop[0].hooks[0].command).toContain('.claude/hooks/stop-check.mjs');
  });
});
