/**
 * Task 1.1 of the add-provenance-page change: the sample output shown on the site comes from
 * src/content/provenance-samples.json, and this test runs the real commands on generated fixture
 * images and fails when any character differs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { comfyPrompt } from './builders/generators';
import { simplePng, textChunk } from './builders/png';
import { inproc, tmpDir } from './helpers/cli';

const SAMPLES_FILE = path.join(__dirname, '..', '..', '..', '..', 'src', 'content', 'provenance-samples.json');

/** Runs the commands on the two fixture images, using the display names the page shows. */
function runSamples() {
  const dir = tmpDir('rc-site-samples-');
  const tagged = path.join(dir, 'photo.png');
  const stripped = path.join(dir, 'photo-stripped.png');
  fs.writeFileSync(tagged, simplePng({ before: [textChunk('prompt', comfyPrompt())] }));
  fs.writeFileSync(stripped, simplePng());
  const read = inproc(['provenance', tagged]);
  const readJson = inproc(['provenance', tagged, '--json']);
  const diff = inproc(['provenance', 'diff', tagged, stripped]);
  const diffJson = inproc(['provenance', 'diff', tagged, stripped, '--json']);
  fs.rmSync(dir, { recursive: true, force: true });
  return {
    read: { command: 'npx @rendercheck/sdk provenance photo.png', text: read.stdout, json: JSON.parse(readJson.stdout) },
    diff: { command: 'npx @rendercheck/sdk provenance diff photo.png photo-stripped.png', text: diff.stdout, json: JSON.parse(diffJson.stdout) },
  };
}

describe('provenance-site-page samples', () => {
  it('provenance-site-page: Samples match the tool', () => {
    const real = runSamples();
    // Maintainers regenerate the data file with UPDATE_PROVENANCE_SAMPLES=1 and review the diff.
    if (process.env.UPDATE_PROVENANCE_SAMPLES === '1') fs.writeFileSync(SAMPLES_FILE, JSON.stringify(real, null, 2) + '\n');
    const onDisk = JSON.parse(fs.readFileSync(SAMPLES_FILE, 'utf8'));
    expect(onDisk.read.command).toBe(real.read.command);
    expect(onDisk.read.text).toBe(real.read.text);
    expect(onDisk.read.json).toEqual(real.read.json);
    expect(onDisk.diff.command).toBe(real.diff.command);
    expect(onDisk.diff.text).toBe(real.diff.text);
    expect(onDisk.diff.json).toEqual(real.diff.json);
  });
});
