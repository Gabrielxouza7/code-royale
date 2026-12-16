/**
 * Publisher that keeps the events in memory, for the tests to read.
 */

// --- IMPORTS ---
import type {
  EventPublisher,
} from '../../src/shared/events/event-publisher.js';

// --- CODE ---
/**
 * An event as it was published.
 */
export interface PublishedEvent {
  name: string;
  data: any;
}

/**
 * Keeps every event, in the order it was published.
 */
export class MemoryEventPublisher implements EventPublisher {
  readonly published: PublishedEvent[] = [];

  /**
   * Keep the event.
   *
   * @param {string} name What happened.
   * @param {object} data The facts.
   *
   * @returns {void}
   */
  publish(name: string, data: object): void {
    this.published.push({ name, data });
  }

  /**
   * Nothing to close.
   *
   * @returns {Promise<void>}
   */
  async close(): Promise<void> {}

  /**
   * The names of the events, in order.
   *
   * @returns {string[]} The names.
   */
  names(): string[] {
    return this.published.map((event) => event.name);
  }

  /**
   * The data of the events with a name.
   *
   * @param {string} name The name.
   *
   * @returns {any[]} Their data, in order.
   */
  named(name: string): any[] {
    return this.published
      .filter((event) => event.name === name)
      .map((event) => event.data);
  }
}
