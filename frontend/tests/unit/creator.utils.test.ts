/**
 * Challenge creator: checks, outputs and the file sent to GitHub.
 */

// --- IMPORTS ---
import type {
  ChallengeDraft,
} from '../../src/modules/creator/creator.types.ts';
import { applyRuns } from '../../src/modules/creator/creator.utils.ts';
import { everyOutputReady } from '../../src/modules/creator/creator.utils.ts';
import { newCase } from '../../src/modules/creator/creator.utils.ts';
import { newDraft } from '../../src/modules/creator/creator.utils.ts';
import { pullRequestLink } from '../../src/modules/creator/creator.utils.ts';
import { stepProblems } from '../../src/modules/creator/creator.utils.ts';
import { toChallengeFile } from '../../src/modules/creator/creator.utils.ts';
import { toChallengeId } from '../../src/modules/creator/creator.utils.ts';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- CODE ---
/**
 * A draft whose every step is done.
 *
 * @returns {ChallengeDraft} The draft.
 */
function doneDraft(): ChallengeDraft {

  const draft = {
    ...newDraft('python', 'print(sum(map(int, input().split())))'),
    title: 'Sum of two',
    description: 'Read A and B and print A + B. Constraints: |A| <= 10^9',
    author: 'ana-dev',
    examples: [newCase('2 5')],
    tests: [newCase('1 1'), newCase('-5 2'), newCase('0 0')],
  };

  return applyRuns(draft, [
    { input: '2 5', status: 'OK', output: '7', stderr: '' },
    { input: '1 1', status: 'OK', output: '2', stderr: '' },
    { input: '-5 2', status: 'OK', output: '-3', stderr: '' },
    { input: '0 0', status: 'OK', output: '0', stderr: '' },
  ]);
}

describe('toChallengeId', () => {

  it('turns a title into a file name', () => {
    expect(toChallengeId('Word count!')).toBe('word-count');
    expect(toChallengeId('  Ação & reação  ')).toBe('acao-reacao');
    expect(toChallengeId('!!!')).toBe('');
  });

  it('keeps it short, never ending in a hyphen', () => {
    const id = toChallengeId('a'.repeat(39) + ' b');

    expect(id.length).toBeLessThanOrEqual(40);
    expect(id.endsWith('-')).toBe(false);
  });
});

describe('stepProblems', () => {

  it('finds nothing missing in a finished draft', () => {
    const draft = doneDraft();

    for (const step of ['idea', 'statement', 'solution', 'cases', 'send']) {
      expect(stepProblems(draft, step as never)).toEqual([]);
    }
  });

  it('asks for a title, a statement, code and a username', () => {
    const draft = newDraft('python', '');

    expect(stepProblems(draft, 'idea')).toHaveLength(1);
    expect(stepProblems(draft, 'statement')).toHaveLength(1);
    expect(stepProblems(draft, 'solution')).toHaveLength(1);
    expect(stepProblems({ ...draft, author: 'not valid!' }, 'send'))
      .toHaveLength(1);
  });

  it('takes the untouched starting code for no solution', () => {
    const template = 'data = input()\n';
    const draft = { ...doneDraft(), code: template };

    expect(stepProblems(draft, 'solution', template)).toHaveLength(1);
    expect(stepProblems(doneDraft(), 'solution', template)).toEqual([]);
  });

  it('asks to run the solution once an input changed', () => {
    const draft = doneDraft();
    const edited = { ...draft, tests: [...draft.tests, newCase('9 9')] };

    expect(everyOutputReady(edited)).toBe(false);
    expect(stepProblems(edited, 'cases'))
      .toEqual(['Run your solution: it fills in every output.']);
  });

  it('refuses a solution that failed on any input', () => {
    const draft = applyRuns(doneDraft(), [
      { input: '2 5', status: 'RUNTIME_ERROR', output: '', stderr: 'boom' },
    ]);

    expect(draft.examples[0]?.status).toBe('RUNTIME_ERROR');
    expect(everyOutputReady(draft)).toBe(false);
  });
});

describe('toChallengeFile', () => {

  it('writes a file the catalog loads, with the author and solution', () => {
    const file = JSON.parse(toChallengeFile(doneDraft()));

    expect(file).toEqual({
      id: 'sum-of-two',
      title: 'Sum of two',
      description: 'Read A and B and print A + B. Constraints: |A| <= 10^9',
      difficulty: 'easy',
      timeLimitSeconds: 300,
      examples: [{ input: '2 5', output: '7' }],
      tests: [
        { input: '1 1', output: '2' },
        { input: '-5 2', output: '-3' },
        { input: '0 0', output: '0' },
      ],
      author: 'ana-dev',
      solution: {
        language: 'python',
        code: 'print(sum(map(int, input().split())))',
      },
    });
  });

  it('puts one case per line, like the catalog', () => {
    expect(toChallengeFile(doneDraft()))
      .toContain('\n    { "input": "1 1", "output": "2" },\n');
  });
});

describe('pullRequestLink', () => {

  it('opens the GitHub editor with the file in it', () => {
    const link = pullRequestLink('sum.json', '{ "a": 1 }');

    expect(link.prefilled).toBe(true);
    expect(link.url).toBe(
      'https://github.com/eduardokairalla1/code-royale/new/main'
        + '/backend/challenges?filename=sum.json'
        + '&value=%7B%20%22a%22%3A%201%20%7D',
    );
  });

  it('leaves a file too big for a link out, to be pasted', () => {
    const link = pullRequestLink('big.json', 'x'.repeat(10_000));

    expect(link.prefilled).toBe(false);
    expect(link.url).not.toContain('value=');
  });
});
