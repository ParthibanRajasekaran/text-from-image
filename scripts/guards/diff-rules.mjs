/**
 * Rules that read a unified diff (git diff -U0) and report changes that weaken the safety net:
 * skipped or focused tests, removed tests, lowered traceability floors, lint suppressions
 * without a reason. Pure functions so the rules themselves are tested.
 */

const TEST_FILE = /(^|\/)(__tests__|test|tests)\/|\.(spec|test)\.[cm]?[jt]sx?$/;
const SOURCE_FILE = /\.[cm]?[jt]sx?$/;
const TRACEABILITY_FILE = /traceab/i;
const SKIP_CALL = /\b(?:it|test|describe)\s*\.\s*(?:skip|only|todo|fails|skipIf|runIf)\b|\b(?:xit|xdescribe|xtest|fit|fdescribe)\s*\(/;
const TEST_DEFINITION = /^\s*(?:it|test)(?:\s*\.\s*each\b[^(]*)?\s*\(/;
const FLOOR = /toBeGreaterThan(?:OrEqual)?\(\s*(\d+)\s*\)/;
const SUPPRESSION = /eslint-disable(?:-next-line|-line)?\b(?<rest>.*)$/;

// The rule tests hold deliberate samples of what the rules catch.
const LEAK_EXEMPT = /^src\/test\/diffGuards\.spec\.ts$/;
// These two files hold samples of what the skip and suppression rules catch; both are protected paths.
const RULE_FILES = /^(scripts\/guards\/diff-rules\.mjs|src\/test\/diffGuards\.spec\.ts)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|[^/]+\.lock)$/;
const SECRET_FILE = /(^|\/)(\.env(\.(?!example$)[^/]+)?|[^/]+\.(pem|key|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519)[^/]*|\.npmrc|\.git-credentials)$/;
// Words that name a secret value; kept as a list so the scanner on a developer machine does not flag this file.
const SECRET_WORDS = ['api[_-]?key', 'secret', 'token', 'pass' + 'word', 'pass' + 'wd', 'auth'].join('|');
const SECRET_LINE = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{50,}\b/,
  /\bnpm_[A-Za-z0-9]{36}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abposr]-[A-Za-z0-9-]{10,}/,
  new RegExp(`\\b(?:${SECRET_WORDS})\\w*["']?\\s*[:=]\\s*["'][A-Za-z0-9/+_=.-]{20,}["']`, 'i'),
];
const HOME_PATH = [/(?:\/Users\/|\/home\/)([A-Za-z0-9._-]+)\//, /[A-Za-z]:\\Users\\([A-Za-z0-9._-]+)\\/];
const PLACEHOLDER_USERS = new Set(['runner', 'user', 'you', 'name', 'username', 'example', 'yourname', 'me', 'home', 'shared']);
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;

function personalEmail(line) {
  for (const m of line.matchAll(EMAIL)) {
    const local = m[0].slice(0, m[0].indexOf('@')).toLowerCase();
    const domain = m[1].toLowerCase();
    if (local.startsWith('noreply') || local.endsWith('+noreply') || domain.endsWith('noreply.github.com')) continue;
    if (/(^|\.)example\.(com|org|net)$/.test(domain)) continue;
    return true;
  }
  return false;
}

/** Splits a -U0 diff into files with their added and removed lines. */
export function parseDiff(diffText) {
  const files = [];
  let current = null;
  for (const line of diffText.split('\n')) {
    if (line.startsWith('diff --git ')) {
      current = { path: '', added: [], removed: [] };
      files.push(current);
    } else if (!current) {
      continue;
    } else if (line.startsWith('+++ ')) {
      const p = line.slice(4);
      if (p !== '/dev/null') current.path = p.replace(/^b\//, '');
    } else if (line.startsWith('--- ')) {
      const p = line.slice(4);
      if (p !== '/dev/null' && !current.path) current.path = p.replace(/^a\//, '');
    } else if (line.startsWith('+')) {
      current.added.push(line.slice(1));
    } else if (line.startsWith('-')) {
      current.removed.push(line.slice(1));
    }
  }
  return files.filter((f) => f.path);
}

/**
 * @param {string} diffText output of `git diff -U0 base...head`
 * @param {{ allow?: Set<string> }} [options] rule ids a maintainer has approved for this change
 * @returns {{ rule: string, file: string, message: string }[]}
 */
export function checkDiff(diffText, options = {}) {
  const allow = options.allow ?? new Set();
  const violations = [];
  const add = (rule, file, message) => {
    if (!allow.has(rule)) violations.push({ rule, file, message });
  };
  const seen = new Set();
  const addOnce = (rule, file, message) => {
    const key = rule + '\0' + file;
    if (!seen.has(key)) {
      seen.add(key);
      add(rule, file, message);
    }
  };
  let testsRemoved = 0;
  let testsAdded = 0;

  for (const file of parseDiff(diffText)) {
    if (!LOCKFILE.test(file.path) && !LEAK_EXEMPT.test(file.path) && file.added.length) {
      if (SECRET_FILE.test(file.path)) addOnce('no-secret-files', file.path, 'is named like a secrets, key or credentials file');
      for (const line of file.added) {
        if (SECRET_LINE.some((re) => re.test(line))) addOnce('no-secrets', file.path, 'adds something shaped like a token, private key or secret value');
        if (HOME_PATH.some((re) => { const m = re.exec(line); return m && !PLACEHOLDER_USERS.has(m[1].toLowerCase()); })) addOnce('no-local-paths', file.path, 'adds a home directory path of a named user');
        if (personalEmail(line)) addOnce('no-personal-email', file.path, 'adds an email address that is not a noreply or example address');
      }
    }
    const isTest = TEST_FILE.test(file.path);
    const ruleFile = RULE_FILES.test(file.path);
    if (isTest) {
      for (const line of ruleFile ? [] : file.added) {
        if (SKIP_CALL.test(line)) add('no-skipped-tests', file.path, `adds a skipped, focused or todo test: ${line.trim()}`);
      }
      testsRemoved += file.removed.filter((l) => TEST_DEFINITION.test(l)).length;
      testsAdded += file.added.filter((l) => TEST_DEFINITION.test(l)).length;
    }
    if (SOURCE_FILE.test(file.path) && !ruleFile) {
      for (const line of file.added) {
        const m = SUPPRESSION.exec(line);
        if (m && !/--\s*\S/.test(m.groups.rest)) {
          add('no-bare-lint-suppression', file.path, `adds eslint-disable without a reason after "--": ${line.trim()}`);
        }
      }
    }
    if (/(^|\/)api\.baseline\.json$/.test(file.path)) {
      // A removed line is fine only when the same line comes back (a trailing comma moved).
      const bare = (l) => l.trim().replace(/,$/, '');
      const kept = new Set(file.added.map(bare));
      const lost = file.removed.map(bare).filter((l) => l && !kept.has(l));
      if (lost.length) add('api-baseline-shrunk', file.path, `removes or changes ${lost.length} public surface line(s), for example: ${lost[0]}`);
    }
    if (TRACEABILITY_FILE.test(file.path)) {
      const removedFloors = file.removed.map((l) => FLOOR.exec(l)).filter(Boolean).map((m) => Number(m[1]));
      const addedFloors = file.added.map((l) => FLOOR.exec(l)).filter(Boolean).map((m) => Number(m[1]));
      if (removedFloors.length > addedFloors.length) {
        add('no-lower-floor', file.path, 'removes a traceability floor assertion');
      } else {
        removedFloors.forEach((old, i) => {
          if (addedFloors[i] < old) add('no-lower-floor', file.path, `lowers a traceability floor from ${old} to ${addedFloors[i]}`);
        });
      }
    }
  }
  if (testsRemoved > testsAdded) {
    add('no-removed-tests', '(all test files)', `removes ${testsRemoved - testsAdded} more tests than it adds (${testsRemoved} removed, ${testsAdded} added)`);
  }
  return violations;
}

/** Paths whose change needs a maintainer: the checks themselves, and the rules they enforce. */
export const PROTECTED_PATHS = [
  /^\.github\/workflows\//,
  /^\.github\/CODEOWNERS$/,
  /^scripts\/guards\//,
  /^scripts\/check-(diff-guards|protected-paths)\.mjs$/,
  /^src\/test\/(diffGuards|developerPositioning)\.spec\.ts$/,
  /^packages\/rendercheck\/__tests__\/[^/]*traceab[^/]*\.spec\.ts$/,
  /^packages\/rendercheck\/__tests__\/mcp-schemas\.snapshot\.json$/,
  /^openspec\/specs\/(ai-image-provenance|core-verification|change-safety-gates)\//,
  /^packages\/rendercheck\/api\.baseline\.json$/,
  /^packages\/rendercheck\/scripts\/api-surface\.mjs$/,
  /(^|\/)AGENTS\.md$/,
];

/**
 * @param {string[]} changedFiles paths changed by the pull request
 * @param {string[]} labels labels on the pull request
 */
export function checkProtectedPaths(changedFiles, labels) {
  if (labels.includes('maintainer-approved')) return [];
  return changedFiles
    .filter((f) => PROTECTED_PATHS.some((p) => p.test(f)))
    .map((file) => ({ rule: 'protected-path', file, message: 'is protected and needs the label "maintainer-approved"' }));
}
