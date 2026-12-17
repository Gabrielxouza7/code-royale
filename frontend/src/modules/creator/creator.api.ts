/**
 * Challenge creator api: run the solution on every input.
 */

// --- IMPORTS ---
import { request } from '../../shared/http.ts';
import type { SolutionRun } from './creator.types.ts';

// --- CODE ---
/**
 * Run a solution once per input.
 *
 * @param {string} language The language id.
 * @param {string} code The solution.
 * @param {string[]} inputs The inputs, examples first.
 *
 * @returns {Promise<SolutionRun[]>} One run per input, in order.
 *
 * @throws {ApiError} When the backend refuses or cannot be reached.
 */
export function runSolution(
  language: string,
  code: string,
  inputs: string[],
): Promise<SolutionRun[]> {
  return request<SolutionRun[]>('POST', '/creator/runs', {
    language,
    code,
    inputs,
  });
}
