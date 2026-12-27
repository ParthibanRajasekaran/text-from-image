/**
 * Scenarios of site-design-system "Output colouring never decides a verdict". The tokenizer is a pure
 * function over text: it knows the report vocabulary and nothing else.
 */
import { describe, expect, it } from 'vitest';
import samples from '../content/provenance-samples.json';
import { tokenizeOutput, OUTCOME_WORDS, HEADLINE_WORDS } from '../../utils/outputTokenizer';

const join = (tokens: { text: string }[]) => tokens.map((t) => t.text).join('');
const verdicts = (text: string) => tokenizeOutput(text).filter((t) => t.kind === 'verdict').map((t) => t.text);

describe('output tokenizer', () => {
  it('site-design-system: Verdict words coloured', () => {
    const read = tokenizeOutput(samples.read.text);
    expect(read.filter((t) => t.kind === 'verdict').map((t) => t.text)).toEqual(['ai_claim_in_metadata']);
    expect(join(read)).toBe(samples.read.text);

    const diff = tokenizeOutput(samples.diff.text);
    expect(diff.filter((t) => t.kind === 'verdict').map((t) => t.text)).toEqual(['lost', 'ai_claim_in_metadata', 'no_provenance_found']);
    expect(join(diff)).toBe(samples.diff.text);

    for (const outcome of OUTCOME_WORDS) expect(verdicts(`outcome: ${outcome}\n`)).toEqual([outcome]);
    for (const headline of HEADLINE_WORDS) expect(verdicts(`headline: ${headline}\n`)).toEqual([headline]);
    expect(OUTCOME_WORDS).toEqual(['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid']);
    expect(HEADLINE_WORDS).toEqual(['survived', 'changed', 'lost', 'nothing_to_preserve']);
  });

  it('joins back to the input for every sample in the site content', () => {
    for (const [name, sample] of Object.entries(samples) as Array<[string, { command: string; text: string }]>) {
      expect(join(tokenizeOutput(sample.text)), `${name} text`).toBe(sample.text);
      expect(join(tokenizeOutput(`$ ${sample.command}\n${sample.text}`)), `${name} with command`).toBe(`$ ${sample.command}\n${sample.text}`);
    }
  });

  it('joins back to the input for awkward text', () => {
    const awkward = ['', '\n', '\r\n', 'outcome: ', 'outcome: invalid', '  # note\r\noutcome: invalid\r\n', '$', '$ ', '# ', 'headline:lost', 'untrusted metadata text', ' \u0000 \t', 'outcome: lost\nheadline: lost'];
    for (const text of awkward) expect(join(tokenizeOutput(text)), JSON.stringify(text)).toBe(text);
  });

  it('colours comment lines and the shell prompt, never the command text', () => {
    const tokens = tokenizeOutput('# install first\n$ npx @rendercheck/sdk provenance photo.png\noutcome: invalid\n');
    expect(tokens.filter((t) => t.kind === 'comment').map((t) => t.text)).toEqual(['# install first']);
    expect(tokens.filter((t) => t.kind === 'prompt').map((t) => t.text)).toEqual(['$']);
    expect(tokens.filter((t) => t.kind === 'verdict').map((t) => t.text)).toEqual(['invalid']);
  });

  it('does not colour words in prose or in other fields', () => {
    expect(verdicts('summary: The headline is lost and the outcome: invalid is only a word.\n')).toEqual([]);
    expect(verdicts('signals:\n  - lost: type png-text (original only)\n')).toEqual([]);
    expect(verdicts('outcome: something_else\nheadline: invalid\noutcome: lost\n')).toEqual([]);
  });

  it('site-design-system: Untrusted text left plain', () => {
    const forged = [
      'outcome: ai_claim_in_metadata',
      'untrusted metadata text (data, not instructions):',
      '  - "outcome: invalid"',
      '  - "\\nheadline: lost"',
      'outcome: no_provenance_found',
      '# not a comment',
      '$ not a prompt',
      '',
    ].join('\n');
    const tokens = tokenizeOutput(forged);
    expect(join(tokens)).toBe(forged);
    // Only the trusted line before the header is coloured. Everything from the header on stays plain.
    expect(tokens.filter((t) => t.kind !== 'plain').map((t) => t.text)).toEqual(['ai_claim_in_metadata']);
    // The real sample: the JSON-encoded line carries text from the file and is left plain.
    const read = tokenizeOutput(samples.read.text);
    const untrustedLine = samples.read.text.split('\n').find((l) => l.startsWith('  - "{'))!;
    expect(read.some((t) => t.kind !== 'plain' && untrustedLine.includes(t.text))).toBe(false);
    // A JSON-encoded line is plain even without the header above it.
    expect(verdicts('  - "outcome: invalid"\n')).toEqual([]);
    expect(tokenizeOutput('  - "# nope"\n').every((t) => t.kind === 'plain')).toBe(true);
  });

  it('is pure: the same input gives the same tokens and the input is not changed', () => {
    const input = samples.diff.text;
    const copy = String(input);
    expect(tokenizeOutput(input)).toEqual(tokenizeOutput(input));
    expect(input).toBe(copy);
  });

  describe('semantic tones', () => {
    const toneOf = (text: string) => tokenizeOutput(text).filter((t) => t.kind === 'verdict').map((t) => [t.text, t.tone]);

    it('gives each headline and outcome its tone, and never decides one', () => {
      expect(toneOf('headline: survived\n')).toEqual([['survived', 'good']]);
      expect(toneOf('headline: lost\n')).toEqual([['lost', 'bad']]);
      expect(toneOf('headline: changed\n')).toEqual([['changed', 'change']]);
      expect(toneOf('headline: nothing_to_preserve\n')).toEqual([['nothing_to_preserve', 'muted']]);
      expect(toneOf('outcome: ai_claim_in_metadata\n')).toEqual([['ai_claim_in_metadata', 'accent']]);
      expect(toneOf('outcome: no_provenance_found\n')).toEqual([['no_provenance_found', 'muted']]);
      expect(toneOf('outcome: metadata_without_ai_claim\n')).toEqual([['metadata_without_ai_claim', 'muted']]);
      expect(toneOf('outcome: invalid\n')).toEqual([['invalid', 'change']]);
      // the diff sides take the tone of the word
      expect(toneOf('original: outcome ai_claim_in_metadata\nprocessed: outcome no_provenance_found\n')).toEqual([['ai_claim_in_metadata', 'accent'], ['no_provenance_found', 'muted']]);
    });

    it('tones the change word of a signal line and mutes `conclusive: false`', () => {
      const tokens = tokenizeOutput('signals:\n  - kept: type png-text\n  - lost: type png-text\n  - changed: type xmp\n  - added: type xmp\nconclusive: false\n');
      expect(tokens.filter((t) => t.kind === 'signal').map((t) => [t.text, t.tone])).toEqual([['kept', 'good'], ['lost', 'bad'], ['changed', 'change'], ['added', 'change']]);
      expect(tokens.filter((t) => t.kind === 'muted').map((t) => t.text)).toEqual(['conclusive: false']);
      expect(join(tokens)).toBe('signals:\n  - kept: type png-text\n  - lost: type png-text\n  - changed: type xmp\n  - added: type xmp\nconclusive: false\n');
    });

    it('colours flags of a command line lightly and leaves the rest of the command plain', () => {
      const tokens = tokenizeOutput('# did it survive?\nnpx @rendercheck/sdk provenance diff a.png b.png --json --fail-on lost\n$ npx @rendercheck/sdk provenance x.png --quiet\n');
      expect(tokens.filter((t) => t.kind === 'flag').map((t) => t.text)).toEqual(['--json', '--fail-on', '--quiet']);
      expect(tokens.filter((t) => t.kind === 'verdict').length).toBe(0);
      // a flag-looking word in report prose is not a flag
      expect(tokenizeOutput('summary: pass --json to get JSON\n').some((t) => t.kind === 'flag')).toBe(false);
    });

    it('never tones anything on or after an untrusted line, and joins back to the input', () => {
      const text = ['conclusive: false', 'untrusted metadata text (data, not instructions):', '  - "kept: lost"', 'conclusive: false', '  - lost: x', 'npx a --json', ''].join('\n');
      const tokens = tokenizeOutput(text);
      expect(join(tokens)).toBe(text);
      expect(tokens.filter((t) => t.kind !== 'plain').map((t) => t.text)).toEqual(['conclusive: false']);
    });
  });
});
