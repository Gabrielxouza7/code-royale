/**
 * Step one: the title, how hard it is and how long a round lasts.
 */

// --- IMPORTS ---
import { SketchFrame } from '../../components/sketch-frame/sketch-frame.tsx';
import { TextField } from '../../components/text-field/text-field.tsx';
import { DIFFICULTIES } from '../room/room.difficulties.ts';
import { DIFFICULTY_LABELS } from '../room/room.difficulties.ts';
import type { ChallengeDifficulty } from '../room/room.types.ts';
import type { StepProps } from './creator.types.ts';
import { DEFAULT_MINUTES } from './creator.utils.ts';
import { LIMITS } from './creator.utils.ts';
import { MINUTE_OPTIONS } from './creator.utils.ts';
import { toChallengeId } from './creator.utils.ts';
import styles from './step-idea.module.css';
import step from './step.module.css';
import { motion } from 'motion/react';

// --- GLOBALS ---
const DIFFICULTY_HINTS: Record<ChallengeDifficulty, string> = {
  easy: 'A warm-up: a loop or two.',
  medium: 'Needs a plan before the code.',
  hard: 'A real fight: think algorithms.',
};

const DIFFICULTY_FILLS: Record<ChallengeDifficulty, string> = {
  easy: 'var(--success)',
  medium: 'var(--crown)',
  hard: 'var(--gem)',
};

// --- CODE ---
/**
 * Render the first step.
 *
 * @param {StepProps} props The draft and how to change it.
 *
 * @returns {JSX.Element} The step.
 */
export function StepIdea({ draft, update }: StepProps) {

  const id = toChallengeId(draft.title);

  /**
   * Pick a difficulty, moving the time along unless it was changed.
   *
   * @param {ChallengeDifficulty} difficulty The one picked.
   *
   * @returns {void}
   */
  function pickDifficulty(difficulty: ChallengeDifficulty): void {

    update((current) => ({
      ...current,
      difficulty,
      minutes: current.minutes === DEFAULT_MINUTES[current.difficulty]
        ? DEFAULT_MINUTES[difficulty]
        : current.minutes,
    }));
  }

  return (
    <section className={step.step}>
      <header className={step.heading}>
        <h2 className={step.title}>What is the challenge?</h2>
        <p className={step.lead}>
          A short name players will remember, and how tough it is.
        </p>
      </header>

      <div className={styles.title}>
        <TextField
          label="Title"
          placeholder="Word count"
          value={draft.title}
          maxLength={LIMITS.title.max}
          autoComplete="off"
          onChange={(event) => {
            const title = event.target.value;
            update((current) => ({ ...current, title }));
          }}
        />
        <p className={styles.file}>
          {id ? <>saved as <code>{id}.json</code></> : '\u00a0'}
        </p>
      </div>

      <div className={styles.group} role="radiogroup" aria-label="Difficulty">
        <span className={step.label}>How hard is it?</span>
        <div className={styles.cards}>
          {DIFFICULTIES.map((difficulty, index) => {
            const picked = draft.difficulty === difficulty;

            return (
              <motion.button
                key={difficulty}
                type="button"
                role="radio"
                aria-checked={picked}
                className={styles.card}
                data-picked={picked}
                style={{ rotate: (index - 1) * 1.5 }}
                whileHover={{ y: -4, rotate: 0 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => pickDifficulty(difficulty)}
              >
                <SketchFrame
                  fill={picked
                    ? DIFFICULTY_FILLS[difficulty]
                    : 'var(--paper-light)'}
                  shadow={picked ? 5 : 2}
                />
                <span className={styles.face}>
                  <span className={styles.name}>
                    {DIFFICULTY_LABELS[difficulty]}
                  </span>
                  <span className={styles.hint}>
                    {DIFFICULTY_HINTS[difficulty]}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className={styles.group} role="radiogroup" aria-label="Time">
        <span className={step.label}>How long does a round last?</span>
        <div className={styles.chips}>
          {MINUTE_OPTIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              role="radio"
              aria-checked={draft.minutes === minutes}
              className={styles.chip}
              onClick={() => update((current) => ({ ...current, minutes }))}
            >
              {minutes} min
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
