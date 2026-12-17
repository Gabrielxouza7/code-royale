/**
 * Challenge creator types: the challenge being written and its runs.
 */

// --- IMPORTS ---
import type { TestStatus } from '../game/game.types.ts';
import type { ChallengeDifficulty } from '../room/room.types.ts';

// --- CODE ---
/**
 * An input and, once the solution ran on it, what it printed.
 */
export interface DraftCase {
  // stable across edits, for list keys and animations
  key: string;
  input: string;
  // null until the solution runs on this input as it is now
  output: string | null;
  status: TestStatus | null;
  // what the solution wrote to stderr, shown when it failed
  stderr: string;
}

/**
 * The challenge as the person writes it, kept in the browser.
 */
export interface ChallengeDraft {
  title: string;
  difficulty: ChallengeDifficulty;
  minutes: number;
  description: string;
  language: string;
  code: string;
  examples: DraftCase[];
  tests: DraftCase[];
  // github username, credited in the game
  author: string;
}

/**
 * What running the solution printed for one input, as the backend answers.
 */
export interface SolutionRun {
  input: string;
  status: TestStatus;
  output: string;
  stderr: string;
}

/**
 * The steps of the creator, in order.
 */
export type CreatorStep = 'idea' | 'statement' | 'solution' | 'cases' | 'send';

/**
 * What every step gets: the draft and how to change it.
 */
export interface StepProps {
  draft: ChallengeDraft;
  update: (change: (draft: ChallengeDraft) => ChallengeDraft) => void;
}
