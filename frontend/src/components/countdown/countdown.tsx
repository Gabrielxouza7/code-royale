/**
 * Countdown over the screen before a round: 5, 4, 3, 2, 1.
 */

// --- IMPORTS ---
import styles from './countdown.module.css';
import { AnimatePresence } from 'motion/react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

// --- CODE ---
/**
 * Props of the countdown.
 */
export interface CountdownProps {
  // the number to show, nothing once it reaches 0
  count: number;
  // a line under the number, e.g. what is coming
  children?: ReactNode;
}

/**
 * Cover the screen with the number left, each one slammed in.
 *
 * @param {CountdownProps} props The number left and the line under it.
 *
 * @returns {JSX.Element} The overlay, while there are seconds left.
 */
export function Countdown({ count, children }: CountdownProps) {

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          className={styles.overlay}
          role="timer"
          aria-live="assertive"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
        >
          <p className={styles.ready}>Get ready!</p>

          <div className={styles.stage}>
            <AnimatePresence mode="popLayout">
              <motion.span
                key={count}
                className={styles.number}
                initial={{ scale: 2.6, rotate: -18, opacity: 0 }}
                animate={{
                  scale: 1,
                  rotate: count % 2 === 0 ? 4 : -4,
                  opacity: 1,
                }}
                exit={{ scale: 0.4, rotate: 20, opacity: 0, y: 40 }}
                transition={{ type: 'spring', stiffness: 800, damping: 20 }}
              >
                {count}
              </motion.span>
            </AnimatePresence>
          </div>

          {children && <div className={styles.hint}>{children}</div>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
