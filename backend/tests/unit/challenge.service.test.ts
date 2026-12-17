/**
 * Challenge catalog: loading and picking.
 */

// --- IMPORTS ---
import {
  ChallengeService,
} from '../../src/modules/challenge/challenge.service.js';
import type {
  ChallengeDifficulty,
} from '../../src/modules/challenge/challenge.types.js';
import { mkdtempSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- GLOBALS ---
const FIXTURES = new URL('../fixtures/challenges/', import.meta.url);

// the least a challenge file needs
const VALID = {
  id: 'same',
  title: 't',
  description: 'd',
  difficulty: 'easy',
  timeLimitSeconds: 1,
  examples: [{ input: '', output: '' }],
  tests: [{ input: '', output: '' }],
};

// --- CODE ---
/**
 * Write challenge files into a fresh temporary directory.
 *
 * @param {Record<string, unknown>} files File name -> json content.
 *
 * @returns {URL} The directory, ending in a slash.
 */
function directoryWith(files: Record<string, unknown>): URL {

  const directory = mkdtempSync(join(tmpdir(), 'challenges-'));

  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(directory, name), JSON.stringify(content));
  }

  return pathToFileURL(`${directory}/`);
}

describe('ChallengeService.load', () => {

  it('loads the real catalog shipped with the backend', () => {
    expect(() => ChallengeService.load()).not.toThrow();
  });

  it('refuses an invalid file, naming it', () => {
    const directory = directoryWith({ 'broken.json': { id: 'broken' } });

    expect(() => ChallengeService.load(directory)).toThrow(/broken\.json/);
  });

  it('refuses repeated ids', () => {
    const directory = directoryWith({
      'a.json': VALID,
      'b.json': VALID,
    });

    expect(() => ChallengeService.load(directory)).toThrow(/Duplicated/);
  });

  it('keeps the author and the solution', () => {
    const challenge = ChallengeService.load(FIXTURES).find('alpha');

    expect(challenge?.author).toBe('ana-dev');
    expect(challenge?.solution?.language).toBe('python');
  });

  it('refuses an author that is not a github username', () => {
    const directory = directoryWith({
      'a.json': { ...VALID, author: 'not a username' },
    });

    expect(() => ChallengeService.load(directory)).toThrow(/author/);
  });

  it('refuses a solution in a language the game does not have', () => {
    const directory = directoryWith({
      'a.json': { ...VALID, solution: { language: 'cobol', code: 'x' } },
    });

    expect(() => ChallengeService.load(directory)).toThrow(/solution/);
  });

  it('refuses an empty catalog', () => {
    expect(() => ChallengeService.load(directoryWith({}))).toThrow(/No/);
  });
});

describe('ChallengeService.pickRandom', () => {

  const service = ChallengeService.load(FIXTURES);
  const every: ChallengeDifficulty[] = ['easy', 'medium', 'hard'];

  it('avoids the challenges already played', () => {
    for (let i = 0; i < 20; i++) {
      expect(service.pickRandom(['alpha'], every)?.id).toBe('beta');
    }
  });

  it('repeats once every challenge was played', () => {
    expect(['alpha', 'beta']).toContain(
      service.pickRandom(['alpha', 'beta'], every)?.id,
    );
  });

  it('draws only the difficulties asked for', () => {
    for (let i = 0; i < 20; i++) {
      expect(service.pickRandom([], ['medium'])?.id).toBe('beta');
    }
  });

  it('repeats within the difficulties once they were all played', () => {
    expect(service.pickRandom(['alpha'], ['easy'])?.id).toBe('alpha');
  });

  it('finds nothing for a difficulty no challenge has', () => {
    expect(service.pickRandom([], ['hard'])).toBeNull();
    expect(service.hasAny(['hard'])).toBe(false);
    expect(service.hasAny(['hard', 'easy'])).toBe(true);
  });
});
