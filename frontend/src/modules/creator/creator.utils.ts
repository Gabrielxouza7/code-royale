/**
 * Challenge creator helpers: checks, outputs and the file sent to GitHub.
 */

// --- IMPORTS ---
import type { Challenge } from '../room/room.types.ts';
import type { ChallengeDifficulty } from '../room/room.types.ts';
import type { ChallengeDraft } from './creator.types.ts';
import type { CreatorStep } from './creator.types.ts';
import type { DraftCase } from './creator.types.ts';
import type { SolutionRun } from './creator.types.ts';

// --- GLOBALS ---
export const CREATOR_STEPS: readonly CreatorStep[] = [
  'idea',
  'statement',
  'solution',
  'cases',
  'send',
];

// how long a round lasts, by default, for each difficulty
export const DEFAULT_MINUTES: Record<ChallengeDifficulty, number> = {
  easy: 5,
  medium: 10,
  hard: 15,
};

export const MINUTE_OPTIONS = [5, 10, 15, 20];

export const LIMITS = {
  title: { min: 3, max: 60 },
  description: { min: 30, max: 4000 },
  examples: { min: 1, max: 3 },
  tests: { min: 3, max: 30 },
};

// where the pull request goes, and where challenges live in it
const REPO_URL = 'https://github.com/eduardokairalla1/code-royale';
const CHALLENGES_PATH = 'backend/challenges';

// past this, browsers and GitHub may refuse the link: the file goes apart
const MAX_URL_LENGTH = 8000;

// the same rule as the backend: letters, digits and single hyphens
const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

// --- CODE ---
/**
 * Where to open the pull request, and whether the file is already in it.
 */
export interface PullRequestLink {
  url: string;
  // false when the file was too big for the link and must be pasted
  prefilled: boolean;
}

/**
 * Start a challenge from scratch.
 *
 * @param {string} language The language the solution starts in.
 * @param {string} code The language's starting code.
 *
 * @returns {ChallengeDraft} An empty draft, one example and three tests.
 */
export function newDraft(language: string, code: string): ChallengeDraft {

  return {
    title: '',
    difficulty: 'easy',
    minutes: DEFAULT_MINUTES.easy,
    description: '',
    language,
    code,
    examples: [newCase()],
    tests: [newCase(), newCase(), newCase()],
    author: '',
  };
}

/**
 * Make an empty case.
 *
 * @param {string} input Its input, empty by default.
 *
 * @returns {DraftCase} The case, not run yet.
 */
export function newCase(input = ''): DraftCase {

  return {
    key: Math.random().toString(36).slice(2),
    input,
    output: null,
    status: null,
    stderr: '',
  };
}

/**
 * Forget what the solution printed, e.g. after the solution changed.
 *
 * @param {DraftCase[]} cases The cases.
 *
 * @returns {DraftCase[]} The same inputs, not run yet.
 */
export function clearOutputs(cases: DraftCase[]): DraftCase[] {

  return cases.map((item) => ({
    ...item,
    output: null,
    status: null,
    stderr: '',
  }));
}

/**
 * Turn a title into the challenge's id, also its file name.
 *
 * @param {string} title The title, e.g. "Word count!".
 *
 * @returns {string} The id, e.g. "word-count"; empty for no letters.
 */
export function toChallengeId(title: string): string {

  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

/**
 * Write what the solution printed into the cases, examples first.
 *
 * @param {ChallengeDraft} draft The draft that was run.
 * @param {SolutionRun[]} runs One run per input, examples then tests.
 *
 * @returns {ChallengeDraft} The draft with its outputs.
 */
export function applyRuns(
  draft: ChallengeDraft,
  runs: SolutionRun[],
): ChallengeDraft {

  /**
   * Fill one case with its run.
   *
   * @param {DraftCase} item The case.
   * @param {SolutionRun | undefined} run Its run, if any.
   *
   * @returns {DraftCase} The case with its output.
   */
  function fill(item: DraftCase, run: SolutionRun | undefined): DraftCase {

    if (!run) {
      return item;
    }

    return {
      ...item,
      output: run.status === 'OK' ? run.output : '',
      status: run.status,
      stderr: run.stderr,
    };
  }

  const offset = draft.examples.length;

  return {
    ...draft,
    examples: draft.examples.map((item, index) => fill(item, runs[index])),
    tests: draft.tests.map((item, index) => fill(item, runs[offset + index])),
  };
}

/**
 * Every input, in the order the backend runs them: examples, then tests.
 *
 * @param {ChallengeDraft} draft The draft.
 *
 * @returns {string[]} The inputs.
 */
export function allInputs(draft: ChallengeDraft): string[] {
  return [...draft.examples, ...draft.tests].map((item) => item.input);
}

/**
 * Tell whether the solution ran fine on every input as they are now.
 *
 * @param {ChallengeDraft} draft The draft.
 *
 * @returns {boolean} True when every case has its output.
 */
export function everyOutputReady(draft: ChallengeDraft): boolean {

  return [...draft.examples, ...draft.tests].every((item) => {
    return item.output !== null && item.status === 'OK';
  });
}

/**
 * List what is missing before leaving a step.
 *
 * @param {ChallengeDraft} draft The draft.
 * @param {CreatorStep} step The step to check.
 * @param {string} template The language's starting code: left as it is,
 *   no solution was written yet.
 *
 * @returns {string[]} What to fix, empty when the step is done.
 */
export function stepProblems(
  draft: ChallengeDraft,
  step: CreatorStep,
  template = '',
): string[] {

  const problems: string[] = [];

  switch (step) {
    case 'idea': {
      const title = draft.title.trim();

      if (title.length < LIMITS.title.min) {
        problems.push('Give it a title, a few words long.');
      } else if (toChallengeId(title) === '') {
        problems.push('The title needs at least a letter or a digit.');
      }
      break;
    }

    case 'statement':
      if (draft.description.trim().length < LIMITS.description.min) {
        problems.push(
          'Tell players what to read, what to print and the limits.',
        );
      }
      break;

    case 'solution':
      if (draft.code.trim() === '' || draft.code.trim() === template.trim()) {
        problems.push('Write the code that solves it.');
      }
      break;

    case 'cases':
      if (draft.examples.length < LIMITS.examples.min) {
        problems.push('Add at least one example.');
      }

      if (draft.tests.length < LIMITS.tests.min) {
        problems.push(`Add at least ${LIMITS.tests.min} hidden tests.`);
      }

      if ([...draft.examples, ...draft.tests].some((item) => {
        return item.input.trim() === '';
      })) {
        problems.push('Every example and test needs an input.');
      } else if (!everyOutputReady(draft)) {
        problems.push('Run your solution: it fills in every output.');
      }
      break;

    case 'send':
      if (!GITHUB_USERNAME.test(draft.author.trim())) {
        problems.push('Type your GitHub username, to credit you.');
      }
      break;
  }

  return problems;
}

/**
 * The challenge as players will see it in a round.
 *
 * @param {ChallengeDraft} draft The draft.
 *
 * @returns {Challenge} The public challenge.
 */
export function toPreviewChallenge(draft: ChallengeDraft): Challenge {

  return {
    id: toChallengeId(draft.title),
    title: draft.title.trim() || 'Your challenge',
    description: draft.description.trim()
      || 'The statement shows up here.',
    difficulty: draft.difficulty,
    timeLimitSeconds: draft.minutes * 60,
    examples: draft.examples.map((item) => ({
      input: item.input,
      output: item.output ?? '?',
    })),
    author: draft.author.trim() || null,
  };
}

/**
 * Write the challenge file the way the catalog's files are written.
 *
 * @param {ChallengeDraft} draft A draft whose every step is done.
 *
 * @returns {string} The json, one case per line.
 */
export function toChallengeFile(draft: ChallengeDraft): string {

  /**
   * Write a list of cases, one per line.
   *
   * @param {DraftCase[]} cases The cases.
   *
   * @returns {string} The json array.
   */
  function caseList(cases: DraftCase[]): string {

    const lines = cases.map((item) => {
      const input = JSON.stringify(item.input);
      const output = JSON.stringify(item.output ?? '');

      return `    { "input": ${input}, "output": ${output} }`;
    });

    return `[\n${lines.join(',\n')}\n  ]`;
  }

  const fields = [
    ['id', JSON.stringify(toChallengeId(draft.title))],
    ['title', JSON.stringify(draft.title.trim())],
    ['description', JSON.stringify(draft.description.trim())],
    ['difficulty', JSON.stringify(draft.difficulty)],
    ['timeLimitSeconds', String(draft.minutes * 60)],
    ['examples', caseList(draft.examples)],
    ['tests', caseList(draft.tests)],
    ['author', JSON.stringify(draft.author.trim())],
    ['solution', [
      '{',
      `    "language": ${JSON.stringify(draft.language)},`,
      `    "code": ${JSON.stringify(draft.code)}`,
      '  }',
    ].join('\n')],
  ];

  const body = fields.map(([name, value]) => `  "${name}": ${value}`);

  return `{\n${body.join(',\n')}\n}\n`;
}

/**
 * The file's name in the catalog.
 *
 * @param {ChallengeDraft} draft The draft.
 *
 * @returns {string} The name, e.g. "word-count.json".
 */
export function toFileName(draft: ChallengeDraft): string {
  return `${toChallengeId(draft.title)}.json`;
}

/**
 * Build the link that opens GitHub's editor with the new file in it.
 *
 * @param {string} fileName The file's name.
 * @param {string} content The file's content.
 *
 * @returns {PullRequestLink} The link; without the file when too long.
 */
export function pullRequestLink(
  fileName: string,
  content: string,
): PullRequestLink {

  const base = `${REPO_URL}/new/main/${CHALLENGES_PATH}`
    + `?filename=${encodeURIComponent(fileName)}`;

  const url = `${base}&value=${encodeURIComponent(content)}`;

  // too long: open the editor empty, the person pastes the file
  if (url.length > MAX_URL_LENGTH) {
    return { url: base, prefilled: false };
  }

  return { url, prefilled: true };
}
