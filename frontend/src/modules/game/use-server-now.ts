/**
 * The server's clock, ticking, for countdowns every player sees alike.
 */

// --- IMPORTS ---
import { useEffect } from 'react';
import { useState } from 'react';

// --- GLOBALS ---
// fine enough for a clock showing seconds
const TICK_MS = 250;

// --- CODE ---
/**
 * Tick with the server's current time.
 *
 * @param {number} clockOffset Server clock minus local clock, in ms.
 * @param {number} tickMs How often to tick; less for faster countdowns.
 *
 * @returns {number} The server's time now, in ms since the epoch.
 */
export function useServerNow(clockOffset: number, tickMs = TICK_MS): number {

  const [now, setNow] = useState(() => Date.now() + clockOffset);

  useEffect(() => {

    const timer = window.setInterval(() => {
      setNow(Date.now() + clockOffset);
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [clockOffset, tickMs]);

  return now;
}
