/**
 * Publisher used when events are turned off: no broker configured.
 */

// --- IMPORTS ---
import type { EventPublisher } from './event-publisher.js';

// --- CODE ---
/**
 * Drops every event.
 */
export class NoEventPublisher implements EventPublisher {

  /**
   * Drop the event.
   *
   * @returns {void}
   */
  publish(): void {}

  /**
   * Nothing to close.
   *
   * @returns {Promise<void>}
   */
  async close(): Promise<void> {}
}
