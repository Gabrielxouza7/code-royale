/**
 * One example or test: its input, and what the solution printed for it.
 */

// --- IMPORTS ---
import { SketchFrame } from '../../components/sketch-frame/sketch-frame.tsx';
import { TextArea } from '../../components/text-area/text-area.tsx';
import { describeStatus } from '../game/game.utils.ts';
import { Mark } from '../game/mark.tsx';
import styles from './case-card.module.css';
import type { DraftCase } from './creator.types.ts';
import { motion } from 'motion/react';

// --- CODE ---
/**
 * Props of the case card.
 */
export interface CaseCardProps {
  // e.g. "Example 1"
  label: string;
  item: DraftCase;
  // false when removing it would leave too few
  removable: boolean;
  onInput: (input: string) => void;
  onRemove: () => void;
}

/**
 * Render a case on its own little sheet.
 *
 * @param {CaseCardProps} props The case and its handlers.
 *
 * @returns {JSX.Element} The card.
 */
export function CaseCard({
  label,
  item,
  removable,
  onInput,
  onRemove,
}: CaseCardProps) {

  const ran = item.status !== null;
  const passed = item.status === 'OK';

  return (
    <motion.li
      layout
      className={styles.card}
      initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.8, rotate: 4 }}
      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
    >
      <SketchFrame fill="var(--paper-light)" shadow={3} />
      <div className={styles.body}>
        <header className={styles.header}>
          <span className={styles.label}>{label}</span>
          <button
            type="button"
            className={styles.remove}
            disabled={!removable}
            aria-label={`Remove ${label.toLowerCase()}`}
            title={removable ? 'Remove' : 'Keep at least this many'}
            onClick={onRemove}
          >
            ✕
          </button>
        </header>

        <div className={styles.grid}>
          <TextArea
            label="Input"
            code
            rows={3}
            placeholder={'3\n4 8 15'}
            value={item.input}
            onChange={(event) => onInput(event.target.value)}
          />

          <div className={styles.output}>
            <span className={styles.outputLabel}>
              {ran && <Mark passed={passed} />}
              Output
            </span>

            {!ran && (
              <p className={styles.pending}>
                Your solution fills this in.
              </p>
            )}

            {ran && passed && (
              <motion.pre
                className={styles.io}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {item.output === '' ? '(prints nothing)' : item.output}
              </motion.pre>
            )}

            {ran && !passed && item.status && (
              <div className={styles.failed}>
                <strong>{describeStatus(item.status)}</strong>
                {item.stderr && <pre className={styles.io}>{item.stderr}</pre>}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.li>
  );
}
