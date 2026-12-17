/**
 * The button that opens the notebook from the editor's toolbar, on
 * phones, where the side tab would cover the page.
 */

// --- IMPORTS ---
import styles from './notebook-button.module.css';

// --- CODE ---
/**
 * Props of the notebook button.
 */
export interface NotebookButtonProps {
  onClick: () => void;
}

/**
 * Render a small pencil button labeled "Notes".
 *
 * @param {NotebookButtonProps} props What to do on click.
 *
 * @returns {JSX.Element} The button.
 */
export function NotebookButton({ onClick }: NotebookButtonProps) {

  return (
    <button
      type="button"
      className={styles.button}
      aria-label="Open the notebook"
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20l1.5-5L16 4.5l3.5 3.5L9 18.5zM14 6.5l3.5 3.5" />
      </svg>
      Notes
    </button>
  );
}
