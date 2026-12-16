/**
 * Event publisher: how a service tells that something happened.
 */

// --- CODE ---
/**
 * Publishes events, without waiting and without ever throwing: what
 * happens with them is the business of whoever reads them.
 */
export interface EventPublisher {

  /**
   * Publish that something happened.
   *
   * @param {string} name What happened, e.g. "round.finished".
   * @param {object} data The facts, in snake_case, times as ISO strings.
   *
   * @returns {void}
   */
  publish(name: string, data: object): void;

  /**
   * Wait for the events being published, then let the broker go.
   *
   * @returns {Promise<void>}
   */
  close(): Promise<void>;
}
