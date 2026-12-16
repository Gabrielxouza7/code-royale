/**
 * Submission events: the facts of running code, as they are published.
 */

// --- CODE ---
/**
 * A player ran their code against the round's examples.
 *
 * @param {string} roundId The round.
 * @param {string} playerId Who ran.
 * @param {string} language In which language.
 *
 * @returns {object} The event's data.
 */
export function examplesRan(
  roundId: string,
  playerId: string,
  language: string,
): object {

  return {
    round_id: roundId,
    player_id: playerId,
    language,
    ran_at: new Date().toISOString(),
  };
}
