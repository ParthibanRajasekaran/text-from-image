/** The option table for `parseArgs`, exported so tests can enumerate every supported option. */
export const OPTIONS = {
  expect: { type: 'string' },
  'ignore-case': { type: 'boolean' },
  exact: { type: 'boolean' },
  'min-confidence': { type: 'string' },
  'min-contrast': { type: 'string' },
  region: { type: 'string' },
  json: { type: 'boolean' },
  agents: { type: 'string' },
  'dry-run': { type: 'boolean' },
  'fail-on': { type: 'string' },
  quiet: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const;
