/**
 * The challenge being written, kept in the browser between visits.
 */

// --- IMPORTS ---
import { readStored } from '../../shared/storage.ts';
import { removeStored } from '../../shared/storage.ts';
import { writeStored } from '../../shared/storage.ts';
import type { ChallengeDraft } from './creator.types.ts';
import * as z from 'zod/mini';

// --- GLOBALS ---
const DRAFT_KEY = 'challenge-draft';

const statusSchema = z.nullable(z.enum([
  'OK',
  'WRONG_ANSWER',
  'COMPILE_ERROR',
  'RUNTIME_ERROR',
  'TIME_LIMIT',
  'OUTPUT_LIMIT',
]));

const caseSchema = z.object({
  key: z.string(),
  input: z.string(),
  output: z.nullable(z.string()),
  status: statusSchema,
  stderr: z.string(),
});

// a draft saved by an older version of the page is dropped, not trusted
const draftSchema = z.object({
  title: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  minutes: z.number(),
  description: z.string(),
  language: z.string(),
  code: z.string(),
  examples: z.array(caseSchema),
  tests: z.array(caseSchema),
  author: z.string(),
});

// --- CODE ---
/**
 * Read the draft left from an earlier visit.
 *
 * @returns {ChallengeDraft | null} The draft, or null when none is kept.
 */
export function readDraft(): ChallengeDraft | null {

  const result = draftSchema.safeParse(readStored<unknown>(DRAFT_KEY));

  return result.success ? result.data : null;
}

/**
 * Keep the draft for the next visit.
 *
 * @param {ChallengeDraft} draft The draft.
 *
 * @returns {void}
 */
export function saveDraft(draft: ChallengeDraft): void {
  writeStored(DRAFT_KEY, draft);
}

/**
 * Forget the draft, e.g. once it was sent.
 *
 * @returns {void}
 */
export function clearDraft(): void {
  removeStored(DRAFT_KEY);
}
