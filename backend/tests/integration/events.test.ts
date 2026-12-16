/**
 * Events: what a room's life publishes, in order, with its facts.
 */

// --- IMPORTS ---
import { createRoom } from '../helpers/test-server.js';
import { joinRoom } from '../helpers/test-server.js';
import { startServer } from '../helpers/test-server.js';
import { TestClient } from '../helpers/test-server.js';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- CODE ---
/**
 * A server with Ana hosting and Bob joined, both connected.
 *
 * @returns The server and both clients.
 */
async function anaAndBob() {

  const server = await startServer();
  const ana = await createRoom(server, 'Ana');
  const bob = await joinRoom(server, ana.code, 'Bob');
  const anaClient = await TestClient.join(server, ana);
  const bobClient = await TestClient.join(server, bob);

  await anaClient.waitFor((room) => room.players.every((p) => p.connected));

  return { server, ana, bob, anaClient, bobClient };
}

describe('events', () => {

  it('tells who left and when the room went away', async () => {
    const { server, ana, bob, anaClient, bobClient } = await anaAndBob();

    await bobClient.emit('room:leave');
    await anaClient.emit('room:leave');

    const { events } = server;
    const [room] = events.named('room.created');

    expect(events.names().slice(3)).toEqual([
      'player.left',
      'player.left',
      'room.closed',
    ]);
    expect(events.named('player.left')).toMatchObject([
      { player_id: bob.playerId, reason: 'leave' },
      { player_id: ana.playerId, reason: 'leave' },
    ]);
    expect(events.named('room.closed')).toMatchObject([
      { room_id: room.room_id, reason: 'empty' },
    ]);
  });
});
