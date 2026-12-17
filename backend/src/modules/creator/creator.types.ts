/**
 * Challenge creator types: what running a solution answers.
 */

// --- IMPORTS ---
import type { ExecutionStatus } from '../executor/executor.types.js';

// --- CODE ---
/**
 * What the solution printed for one input, ready to be its output.
 */
export interface SolutionRun {
  input: string;
  status: ExecutionStatus;
  // normalized, so it is the expected output as is; empty when not OK
  output: string;
  stderr: string;
}
