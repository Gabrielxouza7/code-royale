/**
 * Round events: the facts of a round, as they are published.
 */

// --- IMPORTS ---
import type { Room } from '../room/room.types.js';
import type { Round } from './game.types.js';
import { toPublicRound } from './game.utils.js';

// --- CODE ---
/**
 * A round started.
 *
 * @param {Room} room The room.
 * @param {Round} round Its round.
 *
 * @returns {object} The event's data.
 */
export function roundStarted(room: Room, round: Round): object {

  return {
    round_id: round.id,
    room_id: room.id,
    // every round adds its challenge: the count is the round's number
    number: room.playedChallengeIds.length,
    challenge_id: round.challenge.id,
    difficulty: round.challenge.difficulty,
    difficulties: room.difficulties,
    time_limit_seconds: round.challenge.timeLimitSeconds,
    players: round.results.size,
    started_at: new Date(round.startedAt).toISOString(),
  };
}

/**
 * A round ended, with how everyone did, ranked as players saw it.
 *
 * @param {Room} room The room.
 * @param {Round} round Its finished round.
 * @param {string} reason Why: "time_up" or "everyone_judged".
 *
 * @returns {object} The event's data.
 */
export function roundFinished(
  room: Room,
  round: Round,
  reason: string,
): object {

  const results = toPublicRound(round).results.map((result) => {
    const submission = round.submissions.get(result.playerId);

    return {
      player_id: result.playerId,
      language: submission?.language ?? null,
      submitted_at: toTime(result.submittedAt),
      auto_submitted: result.autoSubmitted,
      passed: result.passed,
      total: result.total,
      position: result.position,
      // the size of the code, never the code
      code_length: submission?.code.length ?? null,
    };
  });

  return {
    ...roundStarted(room, round),
    ended_at: new Date().toISOString(),
    end_reason: reason,
    results,
  };
}

/**
 * A time as published.
 *
 * @param {number | null} time Milliseconds since the epoch, or null.
 *
 * @returns {string | null} The ISO time, or null.
 */
function toTime(time: number | null): string | null {
  return time === null ? null : new Date(time).toISOString();
}
