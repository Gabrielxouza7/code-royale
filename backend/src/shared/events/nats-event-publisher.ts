/**
 * Publisher over NATS JetStream: the only module that knows the broker.
 */

// --- IMPORTS ---
import { describeError } from '../logging/error-fields.js';
import { Event } from '../logging/events.js';
import { log } from '../logging/events.js';
import type { EventPublisher } from './event-publisher.js';
import { jetstream } from '@nats-io/jetstream';
import type { NatsConnection } from '@nats-io/transport-node';
import { connect } from '@nats-io/transport-node';
import type { FastifyBaseLogger } from 'fastify';
import { randomUUID } from 'node:crypto';

// --- GLOBALS ---
// every event goes under this subject, followed by its name
const SUBJECTS = 'royale.events';

// how long a publish may take before it is given up and logged
const PUBLISH_TIMEOUT_MS = 2000;

// --- CODE ---
/**
 * Wraps each event in its envelope and publishes it to JetStream.
 */
export class NatsEventPublisher implements EventPublisher {

  // keeps trying in the background: nothing waits for the broker
  private readonly connection: Promise<NatsConnection>;

  // publishes going on, so closing waits for them
  private readonly pending = new Set<Promise<void>>();

  /**
   * Start connecting.
   *
   * @param {string} url Where NATS is, as "nats://host:4222".
   * @param {string} source Which service publishes, e.g. "backend".
   * @param {FastifyBaseLogger} logger Where failures are logged.
   * @param {string} subjects The subject events go under; tests use their
   *                          own.
   */
  constructor(
    url: string,
    private readonly source: string,
    private readonly logger: FastifyBaseLogger,
    private readonly subjects = SUBJECTS,
  ) {
    this.connection = connect({
      servers: url,
      waitOnFirstConnect: true,
      maxReconnectAttempts: -1,
    });

    // a failed connection is logged by each publish, never left unhandled
    this.connection.catch(() => undefined);
  }

  /**
   * Publish an event, without waiting; a failure is logged and the event
   * is lost.
   *
   * @param {string} name What happened.
   * @param {object} data The facts.
   *
   * @returns {void}
   */
  publish(name: string, data: object): void {

    const publishing = this.send(name, data).catch((error: unknown) => {
      log(this.logger, 'error', Event.EventPublishFailed, {
        event_name: name,
        ...describeError(error).fields,
      });
    });

    this.pending.add(publishing);
    void publishing.finally(() => this.pending.delete(publishing));
  }

  /**
   * Wait for the events being published, then close the connection.
   *
   * @returns {Promise<void>}
   */
  async close(): Promise<void> {

    await Promise.allSettled([...this.pending]);

    // never connected: nothing to close
    const connection = await within(this.connection, PUBLISH_TIMEOUT_MS)
      .catch(() => null);

    await connection?.drain();
  }

  /**
   * Wrap an event in its envelope and publish it to JetStream.
   *
   * @param {string} name What happened.
   * @param {object} data The facts.
   *
   * @returns {Promise<void>}
   */
  private async send(name: string, data: object): Promise<void> {

    const envelope = {
      id: randomUUID(),
      name,
      version: 1,
      source: this.source,
      occurred_at: new Date().toISOString(),
      data,
    };

    const connection = await within(this.connection, PUBLISH_TIMEOUT_MS);

    // the id lets the stream drop a publish that is repeated
    await jetstream(connection).publish(
      `${this.subjects}.${name}`,
      JSON.stringify(envelope),
      { msgID: envelope.id, timeout: PUBLISH_TIMEOUT_MS },
    );
  }
}

/**
 * Wait for a promise, for a while at most.
 *
 * @param {Promise<T>} promise What to wait for.
 * @param {number} ms For how long.
 *
 * @returns {Promise<T>} What the promise resolves to.
 *
 * @throws {Error} When it takes longer.
 */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {

  let timer: NodeJS.Timeout | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('broker unreachable')), ms);
  });

  return Promise.race([promise, timeout])
    .finally(() => clearTimeout(timer));
}
