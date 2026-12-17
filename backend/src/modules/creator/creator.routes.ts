/**
 * Challenge creator http routes.
 */

// --- IMPORTS ---
import { parseInput } from '../../shared/validation.js';
import type { CreatorService } from './creator.service.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

// --- GLOBALS ---
// more than any challenge needs: examples and tests together
const MAX_INPUTS = 40;

// piston refuses bigger requests, see the README
const MAX_INPUT_LENGTH = 30_000;

// --- CODE ---
/**
 * Options received by the creator routes plugin.
 */
interface CreatorRoutesOptions {
  creatorService: CreatorService;
  // language ids enabled in this deployment
  languageIds: string[];
  maxCodeLength: number;
}

/**
 * Register the creator routes.
 *
 * @param {FastifyInstance} app The Fastify instance.
 * @param {CreatorRoutesOptions} options The plugin options.
 *
 * @returns {Promise<void>}
 */
export async function creatorRoutes(
  app: FastifyInstance,
  { creatorService, languageIds, maxCodeLength }: CreatorRoutesOptions,
): Promise<void> {

  const runBodySchema = z.object({
    language: z.string().refine((id) => languageIds.includes(id), {
      message: 'Unsupported language',
    }),
    code: z.string().max(maxCodeLength).refine((code) => code.trim() !== '', {
      message: 'Code is empty',
    }),
    inputs: z.array(z.string().max(MAX_INPUT_LENGTH)).min(1).max(MAX_INPUTS),
  });

  // run a solution against every input, answered with what it printed
  app.post('/creator/runs', async (request, reply) => {
    const { language, code, inputs } = parseInput(
      runBodySchema,
      request.body,
    );

    // never the code itself
    request.wideEvent?.set({
      language,
      code_length: code.length,
      inputs: inputs.length,
    });

    const runs = await creatorService.runSolution({ language, code }, inputs);

    return reply.status(200).send(runs);
  });
}
