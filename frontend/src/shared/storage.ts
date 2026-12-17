/**
 * Browser storage that never throws; blocked storage acts empty.
 */

// --- GLOBALS ---
const PREFIX = 'code-royale:';

// --- CODE ---
/**
 * Read a json value.
 *
 * @param {string} key The key, without the app prefix.
 *
 * @returns {T | null} The value, or null when missing or unreadable.
 */
export function readStored<T>(key: string): T | null {

  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as T);

  // blocked or corrupted: nothing stored
  } catch {
    return null;
  }
}

/**
 * Write a json value.
 *
 * @param {string} key The key, without the app prefix.
 * @param {unknown} value The value.
 *
 * @returns {void}
 */
export function writeStored(key: string, value: unknown): void {

  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));

  // blocked: the value only lives for this page
  } catch {
    // nothing to do
  }
}

/**
 * Remove a value.
 *
 * @param {string} key The key, without the app prefix.
 *
 * @returns {void}
 */
export function removeStored(key: string): void {

  try {
    window.localStorage.removeItem(PREFIX + key);

  // blocked: nothing was stored anyway
  } catch {
    // nothing to do
  }
}

/**
 * Remove every value the site keeps, leaving other sites' alone.
 *
 * @returns {void}
 */
export function clearAllStored(): void {

  try {
    const keys = Object.keys(window.localStorage);

    for (const key of keys.filter((item) => item.startsWith(PREFIX))) {
      window.localStorage.removeItem(key);
    }

  // blocked: nothing was stored anyway
  } catch {
    // nothing to do
  }
}

/**
 * List the keys the site keeps that start a certain way.
 *
 * @param {string} start How the keys start, without the app prefix.
 *
 * @returns {string[]} The keys, without the app prefix.
 */
export function storedKeys(start: string): string[] {

  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFIX + start))
      .map((key) => key.slice(PREFIX.length));

  // blocked: nothing stored
  } catch {
    return [];
  }
}
