/**
 * The creator's steps as numbered circles joined by a pencil line.
 */

// --- IMPORTS ---
import styles from './creator-stepper.module.css';
import type { CreatorStep } from './creator.types.ts';
import { CREATOR_STEPS } from './creator.utils.ts';
import { motion } from 'motion/react';
import type { CSSProperties } from 'react';

// --- GLOBALS ---
const STEP_LABELS: Record<CreatorStep, string> = {
  idea: 'Idea',
  statement: 'Statement',
  solution: 'Solution',
  cases: 'Tests',
  send: 'Send',
};

// --- CODE ---
/**
 * How a step looks: where the person is, complete, visited but missing
 * something, or not reached yet.
 *
 * @param {number} index The step.
 * @param {number} current The step being shown.
 * @param {number} reached The furthest step reached.
 * @param {boolean[]} complete Whether each step has everything it needs.
 *
 * @returns {string} The step's state.
 */
function stepState(
  index: number,
  current: number,
  reached: number,
  complete: boolean[],
): 'current' | 'done' | 'open' | 'ahead' {

  if (index === current) {
    return 'current';
  }

  if (index > reached && index > current) {
    return 'ahead';
  }

  return complete[index] ? 'done' : 'open';
}

/**
 * Props of the stepper.
 */
export interface CreatorStepperProps {
  current: number;
  // the furthest step reached, every one before it can be revisited
  reached: number;
  // whether each step has everything it needs, in order
  complete: boolean[];
  onPick: (index: number) => void;
}

/**
 * Render the steps: the current one circled in crown yellow, the complete
 * ones green.
 *
 * @param {CreatorStepperProps} props Where the person is and can go.
 *
 * @returns {JSX.Element} The stepper.
 */
export function CreatorStepper({
  current,
  reached,
  complete,
  onPick,
}: CreatorStepperProps) {

  return (
    <nav aria-label="Steps">
      <ol className={styles.steps}>
        {CREATOR_STEPS.map((step, index) => {
          const state = stepState(index, current, reached, complete);

          return (
            <motion.li
              key={step}
              className={styles.step}
              data-state={state}
              style={{ '--index': index } as CSSProperties}
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{
                delay: 0.45 + index * 0.08,
                type: 'spring',
                stiffness: 500,
                damping: 15,
              }}
            >
              <button
                type="button"
                className={styles.dot}
                disabled={index > reached}
                aria-current={index === current ? 'step' : undefined}
                aria-label={`${STEP_LABELS[step]}${
                  state === 'open' ? ', not done yet' : ''
                }`}
                onClick={() => onPick(index)}
              >
                {index === current && (
                  <motion.span
                    layoutId="creator-step"
                    className={styles.ring}
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 26,
                    }}
                  />
                )}
                <span className={styles.number}>{index + 1}</span>
              </button>
              <span className={styles.name}>{STEP_LABELS[step]}</span>
            </motion.li>
          );
        })}
      </ol>
    </nav>
  );
}
