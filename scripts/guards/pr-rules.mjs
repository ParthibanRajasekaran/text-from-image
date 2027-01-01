/**
 * Rules that read a pull request description and the list of changed files: the description must
 * say what and why, and the scopes it ticks must cover the scopes the files imply. Pure functions.
 */

export const SCOPES = {
  sdk: 'SDK behaviour',
  provenance: 'Provenance reader',
  site: 'Site or playground',
  docs: 'Docs or OpenSpec',
  ci: 'CI, scripts or repository settings',
  release: 'Release or dependencies',
};

const TEST_FILE = /(^|\/)(__tests__|test|tests)\/|\.(spec|test)\.[cm]?[jt]sx?$/;
const SDK = 'packages/rendercheck/';

/** The scope a file implies, or undefined for files that imply none (tests, unknown paths). */
function scopeOf(file) {
  if (TEST_FILE.test(file)) return undefined;
  if (/^packages\/rendercheck\/src\/provenance\/.*\.[cm]?[jt]sx?$/.test(file)) return 'provenance';
  if (/^packages\/rendercheck\/(package\.json|package-lock\.json|server\.json)$/.test(file) || file.startsWith('docs/release-notes/')) return 'release';
  if (file.startsWith('.github/') || /(^|\/)(AGENTS|CLAUDE)\.md$/.test(file)) return 'ci';
  if (/\.(md|mdx)$/.test(file) || /^(docs|openspec|skills|specs)\//.test(file)) return 'docs';
  if (file.startsWith(SDK + 'scripts/')) return 'ci';
  if (file.startsWith(SDK)) return 'sdk';
  if (/^(\.github\/|scripts\/|vercel\.json$|eslint\.config\.mjs$|vite\.config\.ts$|tsconfig|package\.json$|package-lock\.json$)/.test(file)) return 'ci';
  if (/^(pages|components|src|public|app|hooks|lib|services|utils|types|api)\//.test(file) || /^(index\.html|index\.tsx|index\.css|App\.tsx|router\.tsx|vite-env\.d\.ts)$/.test(file)) return 'site';
  return undefined;
}

export function impliedScopes(files) {
  const found = new Set(files.map(scopeOf).filter(Boolean));
  return Object.keys(SCOPES).filter((s) => found.has(s));
}

/** Scopes whose box is ticked (`- [x]`, any case). */
export function declaredScopes(body) {
  const ticked = [...String(body ?? '').matchAll(/^\s*-\s+\[[xX]\]\s+(.+)$/gm)].map((m) => m[1].trim().toLowerCase());
  return Object.entries(SCOPES)
    .filter(([, label]) => ticked.some((t) => t.startsWith(label.toLowerCase())))
    .map(([id]) => id);
}

/** The text under "## What and why", with comments removed. */
function whatAndWhy(body) {
  const m = /^##\s+What and why\s*\n([\s\S]*?)(?=^##\s|\s*$(?![\s\S]))/m.exec(String(body ?? ''));
  let text = m ? m[1] : '';
  // Remove comments until none are left (nested markers can rebuild one), then an unclosed one.
  for (let before = ''; before !== text; ) {
    before = text;
    text = text.replace(/<!--[\s\S]*?--!?>/g, '');
  }
  // An unclosed comment hides the rest of the section when rendered, so it is not text either.
  return text.replace(/<!--[\s\S]*$/, '').replace(/--!?>/g, '').trim();
}

export function summarise({ declared, implied }) {
  return `### Pull request scope\n\nDeclared: ${declared.join(', ') || 'none'}\n\nImplied by the files: ${implied.join(', ') || 'none'}\n`;
}

/**
 * @param {{ body: string, files: string[], author: string, allow?: Set<string> }} input
 * @returns {{ rule: string, file: string, message: string }[]}
 */
export function checkPullRequest({ body, files, author, allow = new Set() }) {
  if (author === 'dependabot[bot]') return [];
  const out = [];
  const add = (rule, message) => {
    if (!allow.has(rule)) out.push({ rule, file: '(pull request description)', message });
  };
  if (whatAndWhy(body).length < 20) add('pr-description', 'the description needs a "What and why" section of at least 20 characters');
  const declared = declaredScopes(body);
  const implied = impliedScopes(files);
  if (!declared.length) {
    add('pr-scope', 'tick at least one scope in the "Scope" list');
  } else {
    const missing = implied.filter((s) => !declared.includes(s));
    if (missing.length) add('pr-scope', `the files changed imply scopes that are not ticked: ${missing.map((s) => SCOPES[s]).join(', ')}`);
  }
  return out;
}
