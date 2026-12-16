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

  it('tells a round from the room to the results', async () => {
    const { server, ana, bob, anaClient, bobClient } = await anaAndBob();

    await anaClient.emit('game:start');
    await anaClient.waitFor((room) => room.status === 'PLAYING');
    await bobClient.emit('submission:run', SUM);
    await anaClient.emit('submission:submit', SUM);
    await bobClient.emit('submission:submit', SUM);
    await anaClient.waitFor((room) => room.status === 'FINISHED');

    const { events } = server;

    expect(events.names()).toEqual([
      'room.created',
      'player.joined',
      'player.joined',
      'round.started',
      'examples.ran',
      'round.finished',
    ]);

    const [room] = events.named('room.created');
    const joined = events.named('player.joined');
    const [started] = events.named('round.started');
    const [ran] = events.named('examples.ran');
    const [finished] = events.named('round.finished');

    expect(room).toMatchObject({ code: ana.code });
    expect(joined).toMatchObject([
      { player_id: ana.playerId, room_id: room.room_id, joined_as: 'host' },
      { player_id: bob.playerId, room_id: room.room_id, joined_as: 'player' },
    ]);
    expect(started).toMatchObject({
      room_id: room.room_id,
      number: 1,
      players: 2,
    });
    expect(ran).toMatchObject({
      round_id: started.round_id,
      player_id: bob.playerId,
      language: 'python',
    });
    expect(finished).toMatchObject({
      round_id: started.round_id,
      end_reason: 'everyone_judged',
    });
    expect(finished.results).toHaveLength(2);
    expect(finished.results[0]).toMatchObject({
      language: 'python',
      passed: 4,
      total: 4,
      position: 1,
      code_length: PROGRAMS.sum.length,
    });
  });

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
