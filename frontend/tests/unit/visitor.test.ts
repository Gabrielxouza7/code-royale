/**
 * The browser's anonymous id: made once, kept, and never trusted blindly.
 */

// --- IMPORTS ---
import { visitorId } from '../../src/shared/visitor.ts';
import { afterEach } from 'vitest';
import { beforeEach } from 'vitest';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';
import { vi } from 'vitest';

// --- GLOBALS ---
const UUID = /^[0-9a-f-]{36}$/;

// --- CODE ---
/**
 * A browser storage kept in memory.
 *
 * @returns {Storage} The storage.
 */
function memoryStorage(): Storage {

  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

describe('visitorId', () => {

  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: memoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes an id once and keeps it', () => {
    const first = visitorId();

    expect(first).toMatch(UUID);
    expect(visitorId()).toBe(first);
  });

  it('replaces a stored value that is not an id', () => {
    window.localStorage.setItem('code-royale:visitor-id', '"nope"');

    expect(visitorId()).toMatch(UUID);
  });

  it('sends none when the browser cannot make one', () => {
    vi.stubGlobal('crypto', {});

    expect(visitorId()).toBeNull();
  });
});
