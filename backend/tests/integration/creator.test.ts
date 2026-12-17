/**
 * Challenge creator: running a solution to fill in the outputs.
 */

// --- IMPORTS ---
import { PROGRAMS } from '../helpers/fake-executor.js';
import { request } from '../helpers/test-server.js';
import { startServer } from '../helpers/test-server.js';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- GLOBALS ---
const PATH = '/api/creator/runs';

// --- CODE ---
describe('creator runs', () => {

  it('answers what the solution printed for each input', async () => {
    const server = await startServer();

    const { status, body } = await request(server, 'POST', PATH, {
      language: 'python',
      code: PROGRAMS.sum,
      inputs: ['2 5', '-1 1', '10'],
    });

    expect(status).toBe(200);
    expect(body).toEqual([
      { input: '2 5', status: 'OK', output: '7', stderr: '' },
      { input: '-1 1', status: 'OK', output: '0', stderr: '' },
      { input: '10', status: 'OK', output: '10', stderr: '' },
    ]);
  });

  it('answers why the solution failed, with no output', async () => {
    const server = await startServer();

    const { body } = await request(server, 'POST', PATH, {
      language: 'python',
      code: PROGRAMS.compileError,
      inputs: ['1'],
    });

    expect(body).toEqual([{
      input: '1',
      status: 'COMPILE_ERROR',
      output: '',
      stderr: 'syntax error',
    }]);
  });

  it('refuses a disabled language, empty code or no inputs', async () => {
    const server = await startServer({ enabledLanguages: ['python'] });

    const bodies = [
      { language: 'rust', code: PROGRAMS.sum, inputs: ['1'] },
      { language: 'python', code: '  ', inputs: ['1'] },
      { language: 'python', code: PROGRAMS.sum, inputs: [] },
    ];

    for (const body of bodies) {
      const response = await request(server, 'POST', PATH, body);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('request_validation_error');
    }

    expect(server.executor.requests).toHaveLength(0);
  });

  it('shares the run slots with the players', async () => {
    const server = await startServer({ maxConcurrentRuns: 1 });
    const body = { language: 'python', inputs: ['1'] };

    const [slow, busy] = await Promise.all([
      request(server, 'POST', PATH, { ...body, code: PROGRAMS.slowSum }),
      new Promise((resolve) => setTimeout(resolve, 50)).then(() => {
        return request(server, 'POST', PATH, { ...body, code: PROGRAMS.sum });
      }),
    ]);

    expect(slow.status).toBe(200);
    expect(busy.status).toBe(503);
    expect(busy.body.error).toBe('executor_busy_error');
  });

  it('answers 503 when the sandbox is down', async () => {
    const server = await startServer();

    const { status, body } = await request(server, 'POST', PATH, {
      language: 'python',
      code: PROGRAMS.unavailable,
      inputs: ['1'],
    });

    expect(status).toBe(503);
    expect(body.error).toBe('executor_unavailable_error');
  });
});
