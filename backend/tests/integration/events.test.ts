/**
 * Events: what a room's life publishes, in order, with its facts.
 */

// --- IMPORTS ---
import { PROGRAMS } from '../helpers/fake-executor.js';
import { createRoom } from '../helpers/test-server.js';
import { joinRoom } from '../helpers/test-server.js';
import { startServer } from '../helpers/test-server.js';
import { TestClient } from '../helpers/test-server.js';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- GLOBALS ---
const SUM = { language: 'python', code: PROGRAMS.sum };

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

  it('never tells a run the executor could not answer', async () => {
    const { server, anaClient } = await anaAndBob();

    await anaClient.emit('game:start');
    await anaClient.waitFor((room) => room.status === 'PLAYING');

    const failed = await anaClient.emit('submission:run', {
      language: 'python',
      code: PROGRAMS.unavailable,
    });

    await anaClient.emit('submission:run', SUM);

    expect(failed).toMatchObject({ error: 'executor_unavailable_error' });
    expect(server.events.named('examples.ran')).toHaveLength(1);
  });
});
