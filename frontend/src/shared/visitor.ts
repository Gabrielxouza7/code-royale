/**
 * The browser's anonymous id, so the game can tell people apart across
 * rooms without knowing who they are.
 */

// --- IMPORTS ---
import { readStored } from './storage.ts';
import { writeStored } from './storage.ts';

// --- GLOBALS ---
const VISITOR_KEY = 'visitor-id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// --- CODE ---
/**
 * The id this browser plays under: made once, then kept.
 *
 * @returns {string | null} The id, or null when the browser cannot make
 *                          one, e.g. a page not served over https.
 */
export function visitorId(): string | null {

  const stored = readStored<string>(VISITOR_KEY);

  if (typeof stored === 'string' && UUID.test(stored)) {
    return stored;
  }

  // only there on https and localhost
  if (typeof crypto?.randomUUID !== 'function') {
    return null;
  }

  const id = crypto.randomUUID();

  // blocked storage: a new id on every visit, still better than none
  writeStored(VISITOR_KEY, id);

  return id;
}

/**
 * The id this browser plays under, without making one.
 *
 * @returns {string | null} The id, or null when none was made yet.
 */
export function storedVisitorId(): string | null {

  const stored = readStored<string>(VISITOR_KEY);

  return typeof stored === 'string' && UUID.test(stored) ? stored : null;
}
