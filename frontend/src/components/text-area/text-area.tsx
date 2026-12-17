/**
 * Hand-drawn multi-line text field with its label, hint and error.
 */

// --- IMPORTS ---
import { SketchFrame } from '../sketch-frame/sketch-frame.tsx';
import styles from './text-area.module.css';
import { AnimatePresence } from 'motion/react';
import { motion } from 'motion/react';
import type { TextareaHTMLAttributes } from 'react';
import { useId } from 'react';
import { useState } from 'react';

// --- CODE ---
/**
 * Props of the text area.
 */
export interface TextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  // a line under the label, saying what to write
  hint?: string;
  error?: string | null;
  // monospaced, for program inputs and outputs
  code?: boolean;
}

/**
 * Render a labelled, sketched text area.
 *
 * @param {TextAreaProps} props The label, hint, error and native props.
 *
 * @returns {JSX.Element} The field.
 */
export function TextArea({
  label,
  hint,
  error,
  code = false,
  className,
  onFocus,
  onBlur,
  ...props
}: TextAreaProps) {

  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [focused, setFocused] = useState(false);

  const describedBy = [hint ? hintId : '', error ? errorId : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint && <p id={hintId} className={styles.hint}>{hint}</p>}
      <div className={styles.box}>
        <SketchFrame
          fill="var(--paper-light)"
          stroke={error ? 'var(--danger)' : 'var(--ink)'}
          shadow={focused ? 4 : 0}
        />
        <textarea
          {...props}
          id={id}
          className={`${styles.input} ${code ? styles.code : ''}`}
          spellCheck={code ? false : props.spellCheck}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
      </div>
      <AnimatePresence>
        {error && (
          <motion.p
            key={error}
            id={errorId}
            className={styles.error}
            role="alert"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: [6, -4, 2, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
