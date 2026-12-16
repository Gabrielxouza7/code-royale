/**
 * Publishing to a real NATS: the envelope, and a broker that is down.
 */

// --- IMPORTS ---
import {
  NatsEventPublisher,
} from '../../src/shared/events/nats-event-publisher.js';
import { jetstreamManager } from '@nats-io/jetstream';
import type { JetStreamManager } from '@nats-io/jetstream';
import { connect } from '@nats-io/transport-node';
import type { NatsConnection } from '@nats-io/transport-node';
import type { FastifyBaseLogger } from 'fastify';
import { randomUUID } from 'node:crypto';
import { afterAll } from 'vitest';
import { beforeAll } from 'vitest';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { vi } from 'vitest';

// --- GLOBALS ---
const NATS_URL = process.env.NATS_URL as string;

// a port nothing listens on
const NOWHERE = 'nats://127.0.0.1:1';

// --- CODE ---
/**
 * A logger whose calls the tests can read.
 *
 * @returns {FastifyBaseLogger} The logger.
 */
function fakeLogger(): FastifyBaseLogger {

  const logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };

  return logger as unknown as FastifyBaseLogger;
}

describe('NatsEventPublisher', () => {

  // a stream of this test's own, so nothing else reads its events
  const subjects = `test.${randomUUID()}`;
  const stream = `TEST_${randomUUID().replaceAll('-', '')}`;

  let connection: NatsConnection;
  let manager: JetStreamManager;

  beforeAll(async () => {
    connection = await connect({ servers: NATS_URL });
    manager = await jetstreamManager(connection);
    await manager.streams.add({ name: stream, subjects: [`${subjects}.>`] });
  });

  afterAll(async () => {
    await manager.streams.delete(stream);
    await connection.close();
  });

  it('publishes the event in its envelope, once', async () => {
    const logger = fakeLogger();
    const events = new NatsEventPublisher(
      NATS_URL,
      'backend',
      logger,
      subjects,
    );

    events.publish('round.started', { round_id: 'r1' });
    await events.close();

    const message = await manager.streams.getMessage(stream, {
      last_by_subj: `${subjects}.round.started`,
    });
    const envelope = message?.json<any>();

    expect(envelope).toMatchObject({
      name: 'round.started',
      version: 1,
      source: 'backend',
      data: { round_id: 'r1' },
    });
    expect(message?.header.get('Nats-Msg-Id')).toBe(envelope.id);
    expect(Date.parse(envelope.occurred_at)).not.toBeNaN();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('logs and drops events while the broker is down', async () => {
    const logger = fakeLogger();
    const events = new NatsEventPublisher(NOWHERE, 'backend', logger);

    expect(() => events.publish('round.started', {})).not.toThrow();
    await events.close();

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'event_publish_failed',
        event_name: 'round.started',
      }),
      'event_publish_failed',
    );
  });
});
