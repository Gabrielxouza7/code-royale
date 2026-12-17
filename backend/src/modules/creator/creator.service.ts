/**
 * Challenge creator: runs a reference solution to fill in the outputs.
 */

// --- IMPORTS ---
import type { RedisClient } from '../../shared/redis/redis.js';
import { Semaphore } from '../../shared/redis/semaphore.js';
import { ExecutorBusyError } from '../executor/executor.errors.js';
import type { CodeExecutor } from '../executor/executor.types.js';
import type { Draft } from '../game/game.types.js';
import { normalizeOutput } from '../submission/submission.utils.js';
import type { SolutionRun } from './creator.types.js';
import { randomUUID } from 'node:crypto';

// --- CODE ---
/**
 * Settings of the creator service.
 */
export interface CreatorServiceOptions {
  // runs at once, shared with the players' example runs
  maxConcurrentRuns: number;
  // the longest a run may hold its slot before it counts as lost
  runTimeoutMs: number;
}

/**
 * Runs the solution of a challenge being written, outside any room.
 */
export class CreatorService {

  // the same slots as the example runs: one pool for the sandbox
  private readonly runs: Semaphore;

  /**
   * Create the service.
   *
   * @param {CodeExecutor} executor Runs the code in a sandbox.
   * @param {RedisClient} redis Holds the run slots.
   * @param {CreatorServiceOptions} options Limits.
   */
  constructor(
    private readonly executor: CodeExecutor,
    redis: RedisClient,
    options: CreatorServiceOptions,
  ) {
    this.runs = new Semaphore(
      redis,
      'runs',
      options.maxConcurrentRuns,
      options.runTimeoutMs,
    );
  }

  /**
   * Run the solution once per input, all in parallel.
   *
   * @param {Draft} solution The language and the code.
   * @param {string[]} inputs The inputs of the examples and tests.
   *
   * @returns {Promise<SolutionRun[]>} One run per input, in order.
   *
   * @throws {ExecutorBusyError} When too many runs are already going.
   * @throws {ExecutorUnavailableError} When the sandbox is down.
   */
  async runSolution(
    solution: Draft,
    inputs: string[],
  ): Promise<SolutionRun[]> {

    const holder = randomUUID();

    if (!(await this.runs.acquire(holder))) {
      throw new ExecutorBusyError({ creator: true });
    }

    try {
      const results = await Promise.all(inputs.map((input) => {
        return this.executor.run({ ...solution, stdin: input });
      }));

      return results.map((result, index) => ({
        input: inputs[index] as string,
        status: result.status,
        output: result.status === 'OK' ? normalizeOutput(result.stdout) : '',
        stderr: result.stderr,
      }));

    } finally {
      await this.runs.release(holder);
    }
  }
}
