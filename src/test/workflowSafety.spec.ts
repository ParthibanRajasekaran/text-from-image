import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '..', '..', '.github', 'workflows');

/** Workflows allowed to read secrets (other than the built-in token), and why. */
export const SECRET_WORKFLOWS: Record<string, string> = {
  'deploy.yml': 'deploys to Vercel; runs on a pull request only with the deploy:preview label',
};
/** Workflows allowed to mint an OIDC token, and why. */
export const OIDC_WORKFLOWS: Record<string, string> = {
  'release-rendercheck.yml': 'npm trusted publishing with provenance',
  'publish-mcp-registry.yml': 'MCP Registry publishing by GitHub OIDC',
};

const UNTRUSTED =
  /\$\{\{\s*[^}]*(?:github\.event\.(?:pull_request|issue|comment|review|review_comment|discussion|head_commit|commits|pages|workflow_run)[^}]*\.(?:title|body|head_ref|ref|label|name|email|message|login)|github\.head_ref)[^}]*\}\}/;

export interface Finding {
  file: string;
  line: number;
  message: string;
}

/** Unpinned external actions: anything that is not a local path, a docker image or a 40-hex SHA. */
export function unpinnedActions(file: string, text: string): Finding[] {
  const out: Finding[] = [];
  text.split('\n').forEach((line, i) => {
    const m = /^\s*(?:-\s+)?uses:\s*([^\s#]+)/.exec(line);
    if (!m || m[1].startsWith('./') || m[1].startsWith('docker://')) return;
    if (!/@[0-9a-f]{40}$/.test(m[1])) out.push({ file, line: i + 1, message: `action ${m[1]} is not pinned to a commit SHA` });
  });
  return out;
}

export function missingPermissions(file: string, text: string): Finding[] {
  return /^permissions:/m.test(text) ? [] : [{ file, line: 1, message: 'no top-level permissions key' }];
}

export function usesPullRequestTarget(file: string, text: string): Finding[] {
  return text.split('\n').flatMap((line, i) =>
    /^\s*pull_request_target\s*:/.test(line) || /\bon:\s*\[?[^\n]*pull_request_target/.test(line) ? [{ file, line: i + 1, message: 'uses pull_request_target' }] : [],
  );
}

export function secretUse(file: string, text: string): Finding[] {
  if (file in SECRET_WORKFLOWS) return [];
  return text.split('\n').flatMap((line, i) =>
    /secrets\.(?!GITHUB_TOKEN\b)[A-Za-z_]/.test(line) ? [{ file, line: i + 1, message: 'uses a secret but is not on the allowlist' }] : [],
  );
}

export function oidcUse(file: string, text: string): Finding[] {
  if (file in OIDC_WORKFLOWS) return [];
  return text.split('\n').flatMap((line, i) => (/^\s*id-token:\s*write\b/.test(line) ? [{ file, line: i + 1, message: 'id-token: write outside the allowlist' }] : []));
}

/** Untrusted event text anywhere except an `if:` condition or an `env:` assignment. */
export function untrustedInterpolation(file: string, text: string): Finding[] {
  return text.split('\n').flatMap((line, i) => {
    if (!UNTRUSTED.test(line)) return [];
    if (/^\s*(?:-\s+)?if:/.test(line)) return [];
    if (/^\s+[A-Z][A-Z0-9_]*:\s*\$\{\{/.test(line)) return [];
    return [{ file, line: i + 1, message: 'untrusted event text is interpolated outside an if: or env: line' }];
  });
}

const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
const all = (check: (f: string, t: string) => Finding[]) => files.flatMap((f) => check(f, readFileSync(join(dir, f), 'utf8')));
const show = (fs: Finding[]) => fs.map((f) => `${f.file}:${f.line} ${f.message}`);

describe('change-safety-gates: workflow safety checks', () => {
  it('change-safety-gates: Unpinned action', () => {
    const sha = 'a'.repeat(40);
    const text = ['steps:', '  - uses: actions/checkout@v7', `  - uses: actions/setup-node@${sha} # v7`, '  - uses: ./local', '  - uses: docker://alpine:3', '    uses: x/y@' + sha.slice(1)].join('\n');
    expect(unpinnedActions('w.yml', text).map((f) => f.line)).toEqual([2, 6]);
    expect(unpinnedActions('w.yml', `      - uses: actions/checkout@${sha}`)).toEqual([]);
  });

  it('change-safety-gates: Missing permissions', () => {
    expect(missingPermissions('w.yml', 'on: push\njobs: {}')).toHaveLength(1);
    expect(missingPermissions('w.yml', 'on: push\npermissions: {}\n')).toEqual([]);
    expect(missingPermissions('w.yml', 'jobs:\n  a:\n    permissions: read-all')).toHaveLength(1);
  });

  it('change-safety-gates: Secret in an unlisted workflow', () => {
    expect(secretUse('other.yml', 'run: echo ${{ secrets.NPM_TOKEN }}')).toHaveLength(1);
    expect(secretUse('other.yml', 'token: ${{ secrets.GITHUB_TOKEN }}')).toEqual([]);
    expect(secretUse('deploy.yml', 'run: echo ${{ secrets.VERCEL_TOKEN }}')).toEqual([]);
    expect(oidcUse('guards.yml', '  id-token: write')).toHaveLength(1);
    expect(oidcUse('release-rendercheck.yml', '  id-token: write')).toEqual([]);
    expect(oidcUse('guards.yml', '  id-token: none')).toEqual([]);
  });

  it('change-safety-gates: Untrusted text in a shell step', () => {
    const bad = ['run: echo "${{ github.event.pull_request.title }}"', 'run: git checkout ${{ github.head_ref }}', 'run: echo ${{ github.event.head_commit.message }}', 'run: echo ${{ github.event.issue.body }}'];
    for (const line of bad) expect(untrustedInterpolation('w.yml', line), line).toHaveLength(1);
    const fine = ["if: contains(github.event.pull_request.title, '[skip deploy]')", "      - if: ${{ contains(github.event.pull_request.title, 'x') }}", '  TITLE: ${{ github.event.pull_request.title }}', 'run: echo "$TITLE"', 'run: echo ${{ github.event.pull_request.number }}', 'run: echo ${{ github.sha }}'];
    for (const line of fine) expect(untrustedInterpolation('w.yml', line), line).toEqual([]);
    expect(usesPullRequestTarget('w.yml', 'on:\n  pull_request_target:\n    types: [opened]')).toHaveLength(1);
    expect(usesPullRequestTarget('w.yml', '# pull_request_target is blocked\non:\n  pull_request:')).toEqual([]);
  });

  it('change-safety-gates: Current workflows comply', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(show(all(unpinnedActions))).toEqual([]);
    expect(show(all(missingPermissions))).toEqual([]);
    expect(show(all(usesPullRequestTarget))).toEqual([]);
    expect(show(all(secretUse))).toEqual([]);
    expect(show(all(oidcUse))).toEqual([]);
    expect(show(all(untrustedInterpolation))).toEqual([]);
  });
});
