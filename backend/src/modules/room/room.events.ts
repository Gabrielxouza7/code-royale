/**
 * Room events: the facts of a room's life, as they are published.
 */

// --- IMPORTS ---
import type { Player } from './room.types.js';
import type { Room } from './room.types.js';

// --- CODE ---
/**
 * How someone got into a room: created it, joined the lobby, or joined
 * while a round was running.
 */
export type JoinedAs = 'host' | 'player' | 'late';

/**
 * A room was created.
 *
 * @param {Room} room The room.
 *
 * @returns {object} The event's data.
 */
export function roomCreated(room: Room): object {

  return {
    room_id: room.id,
    code: room.code,
    created_at: new Date(room.createdAt).toISOString(),
  };
}

/**
 * Someone joined a room.
 *
 * @param {Room} room The room.
 * @param {Player} player Who joined.
 * @param {JoinedAs} joinedAs How they got in.
 *
 * @returns {object} The event's data.
 */
export function playerJoined(
  room: Room,
  player: Player,
  joinedAs: JoinedAs,
): object {

  return {
    player_id: player.id,
    room_id: room.id,
    visitor_id: player.visitorId,
    joined_as: joinedAs,
    joined_at: new Date(player.joinedAt).toISOString(),
  };
}

/**
 * Someone left a room that stays.
 *
 * @param {string} playerId Who left.
 * @param {string} reason Why: "leave" or "grace_expired".
 *
 * @returns {object} The event's data.
 */
export function playerLeft(playerId: string, reason: string): object {
  return { player_id: playerId, reason, left_at: new Date().toISOString() };
}

/**
 * A room went away.
 *
 * @param {Room} room The room.
 * @param {string} reason Why: "empty" or "expired".
 *
 * @returns {object} The event's data.
 */
export function roomClosed(room: Room, reason: string): object {
  return { room_id: room.id, reason, closed_at: new Date().toISOString() };
}
