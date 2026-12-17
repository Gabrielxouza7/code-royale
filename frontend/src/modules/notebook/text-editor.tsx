/**
 * A box to type a block of text in, right where it sits on the sheet.
 */

// --- IMPORTS ---
import type { TextNote } from './notebook.types.ts';
import { LINE_HEIGHT } from './notebook.utils.ts';
import { noteLines } from './notebook.utils.ts';
import { noteScale } from './notebook.utils.ts';
import { SHEET } from './notebook.utils.ts';
import styles from './text-editor.module.css';
import { measureText } from './text-measure.ts';
import type { CSSProperties } from 'react';
import type { KeyboardEvent } from 'react';

// --- CODE ---
/**
 * Props of the text editor.
 */
export interface TextEditorProps {
  note: TextNote;
  onChange: (text: string) => void;
  // typing is over: escape, ctrl+enter or a click elsewhere
  onDone: () => void;
}

/**
 * Render a text box over the sheet, sized and placed like the block.
 *
 * @param {TextEditorProps} props The block of text and what to do with it.
 *
 * @returns {JSX.Element} The text box.
 */
export function TextEditor({ note, onChange, onDone }: TextEditorProps) {

  const scale = noteScale(note);
  const rows = Math.max(1, noteLines(note, measureText).length);

  /**
   * Finish on escape or ctrl+enter; enter alone breaks the line.
   *
   * @param {KeyboardEvent<HTMLTextAreaElement>} event The key pressed.
   *
   * @returns {void}
   */
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {

    if (event.key === 'Escape'
      || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
      // the notebook closes on escape: this one only ends the typing
      event.stopPropagation();
      event.preventDefault();
      onDone();
    }
  }

  // sheet units turned into the sheet's shown size, through its width
  const style = {
    '--left': note.x / SHEET.width,
    '--top': note.y / SHEET.height,
    '--width': note.width / SHEET.width,
    '--size': note.size / SHEET.width,
    '--line': (LINE_HEIGHT * scale) / SHEET.width,
    '--rows': rows,
    color: note.color,
  } as CSSProperties;

  return (
    <textarea
      className={styles.editor}
      style={style}
      aria-label="Text on the drawing"
      placeholder="Type here..."
      spellCheck={false}
      autoFocus
      value={note.text}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        // editing a block picks up where its text ends
        const end = event.target.value.length;
        event.target.setSelectionRange(end, end);
      }}
      onBlur={onDone}
    />
  );
}
