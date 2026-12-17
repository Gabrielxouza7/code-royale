/**
 * The player's notebook: a sheet to draw and write on during the round,
 * slid in from the left, beside the editor.
 */

// --- IMPORTS ---
import { Button } from '../../components/button/button.tsx';
import {
  ConfirmDialog,
} from '../../components/confirm-dialog/confirm-dialog.tsx';
import type { Challenge } from '../room/room.types.ts';
import { DrawingTools } from './drawing-tools.tsx';
import { downloadDrawing } from './notebook.export.ts';
import { downloadText } from './notebook.export.ts';
import styles from './notebook.module.css';
import type { NotebookTool } from './notebook.types.ts';
import { PEN_COLORS } from './notebook.utils.ts';
import { MARKER_COLOR } from './notebook.utils.ts';
import { placeText } from './notebook.utils.ts';
import { SketchPad } from './sketch-pad.tsx';
import { measureText } from './text-measure.ts';
import { useNotebook } from './use-notebook.ts';
import { AnimatePresence } from 'motion/react';
import { motion } from 'motion/react';
import { useCallback } from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import type { KeyboardEvent } from 'react';

// --- GLOBALS ---
type Page = 'draw' | 'write';

// where pasting is left to the page: fields and the code editor
const EDITABLE = 'input, textarea, [contenteditable], .monaco-editor';

const PAGES: { id: Page; label: string }[] = [
  { id: 'draw', label: 'Draw' },
  { id: 'write', label: 'Write' },
];

// --- CODE ---
/**
 * Props of the notebook.
 */
export interface NotebookProps {
  // unique per room and round: every round gets a blank sheet
  roundKey: string;
  challenge: Challenge;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Render the notebook's tab and, once opened, the notebook.
 *
 * @param {NotebookProps} props The round, its challenge and whether open.
 *
 * @returns {JSX.Element} The notebook.
 */
export function Notebook({
  roundKey,
  challenge,
  open,
  onOpenChange,
}: NotebookProps) {

  const { notebook, setMarks, setText, undo, canUndo } = useNotebook(
    roundKey,
  );

  const [page, setPage] = useState<Page>('draw');
  const [tool, setTool] = useState<NotebookTool>('pen');
  const [penColor, setPenColor] = useState(PEN_COLORS[0] ?? '#1a1a1a');
  const [confirmClear, setConfirmClear] = useState(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);

  // alt+n opens and closes it, even from the editor
  useEffect(() => {

    /**
     * Toggle the notebook on its shortcut.
     *
     * @param {globalThis.KeyboardEvent} event The key pressed.
     *
     * @returns {void}
     */
    function handleKey(event: globalThis.KeyboardEvent): void {

      if (event.altKey && !event.ctrlKey && !event.metaKey
        && event.code === 'KeyN') {
        event.preventDefault();
        event.stopPropagation();
        onOpenChange(!open);
      }
    }

    window.addEventListener('keydown', handleKey, true);

    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onOpenChange]);

  // once opened, keys go to it: escape closes it
  const focusOnOpen = useCallback((element: HTMLElement | null) => {
    element?.focus({ preventScroll: true });
  }, []);

  // ctrl+v or cmd+v pastes on the drawing while it is shown; listened to
  // on the whole page, since the browser sends the paste to wherever text
  // is selected, like the statement just copied
  useEffect(() => {

    if (!open || page !== 'draw') {
      return;
    }

    /**
     * Paste on the drawing, unless typing somewhere that pastes itself.
     *
     * @param {globalThis.ClipboardEvent} event The paste.
     *
     * @returns {void}
     */
    function handlePaste(event: globalThis.ClipboardEvent): void {

      const target = event.target instanceof Element ? event.target : null;

      // fields and the code editor, which takes text its own way
      if (target?.closest(EDITABLE)) {
        return;
      }

      const text = event.clipboardData?.getData('text/plain') ?? '';

      event.preventDefault();

      if (text.trim() !== '') {
        setMarks((marks) => {
          return [...marks, placeText(marks, text, penColor, measureText)];
        }, true);
      }
    }

    document.addEventListener('paste', handlePaste);

    return () => document.removeEventListener('paste', handlePaste);
  }, [open, page, penColor, setMarks]);

  /**
   * Close it on escape, from inside it.
   *
   * @param {KeyboardEvent} event The key pressed.
   *
   * @returns {void}
   */
  function handleKeyDown(event: KeyboardEvent): void {

    if (event.key === 'Escape' && !confirmClear) {
      onOpenChange(false);
    }

    // undo the drawing, not the browser's own; a text box undoes itself
    const typing = event.target instanceof Element
      && event.target.closest(EDITABLE) !== null;

    if (page === 'draw' && !typing && (event.ctrlKey || event.metaKey)
      && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
    }
  }

  /**
   * Put text on the drawing, under what is already there.
   *
   * @param {string} text The text.
   *
   * @returns {void}
   */
  function addText(text: string): void {

    if (text.trim() === '') {
      return;
    }

    setMarks((marks) => {
      const note = placeText(marks, text, penColor, measureText);
      return [...marks, note];
    }, true);
  }

  /**
   * Paste copied text on the drawing, from the button.
   *
   * @returns {Promise<void>} Resolves once pasted.
   */
  async function pasteFromClipboard(): Promise<void> {

    try {
      addText(await navigator.clipboard.readText());
      setPasteBlocked(false);

    // the browser keeps the clipboard to itself: the shortcut still works
    } catch {
      setPasteBlocked(true);
    }
  }

  /**
   * Save a copy of the page being shown.
   *
   * @returns {void}
   */
  function download(): void {

    const name = `code-royale-${challenge.id}-notes`;

    if (page === 'draw') {
      void downloadDrawing(notebook.marks, challenge.title, name);
    } else {
      downloadText(notebook.text, challenge.title, name);
    }
  }

  const empty = page === 'draw'
    ? notebook.marks.length === 0
    : notebook.text.trim() === '';

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            className={styles.tab}
            title="Notebook (Alt+N)"
            initial={{ x: -60 }}
            animate={{ x: 0 }}
            exit={{ x: -60 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={() => onOpenChange(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20l1.5-5L16 4.5l3.5 3.5L9 18.5zM14 6.5l3.5 3.5" />
            </svg>
            <span>Notebook</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.aside
            className={styles.drawer}
            aria-label="Notebook"
            initial={{ x: '-105%' }}
            animate={{ x: 0 }}
            exit={{ x: '-105%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            tabIndex={-1}
            ref={focusOnOpen}
            onKeyDown={handleKeyDown}
          >
            <header className={styles.header}>
              <h2 className={styles.title}>Notebook</h2>

              <div className={styles.pages} role="tablist">
                {PAGES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    className={styles.page}
                    aria-selected={page === item.id}
                    onClick={() => setPage(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={styles.close}
                aria-label="Close the notebook"
                title="Close (Esc)"
                onClick={() => onOpenChange(false)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className={styles.body}>
              {page === 'draw'
                ? (
                  <>
                    <DrawingTools
                      tool={tool}
                      color={penColor}
                      canUndo={canUndo}
                      canClear={notebook.marks.length > 0}
                      onTool={setTool}
                      onColor={(color) => {
                        setPenColor(color);
                        setTool((current) => {
                          return current === 'text' ? 'text' : 'pen';
                        });
                      }}
                      onPaste={() => void pasteFromClipboard()}
                      onUndo={undo}
                      onClear={() => setConfirmClear(true)}
                    />
                    {pasteBlocked && (
                      <p className={styles.hint} role="status">
                        The browser keeps the clipboard to itself here:
                        press Ctrl+V (Cmd+V on a Mac) to paste.
                      </p>
                    )}
                    <SketchPad
                      marks={notebook.marks}
                      tool={tool}
                      color={tool === 'marker' ? MARKER_COLOR : penColor}
                      onChange={setMarks}
                    />
                  </>
                )
                : (
                  <textarea
                    className={styles.lined}
                    aria-label="Your notes"
                    placeholder={'Ideas, edge cases, the plan...'}
                    spellCheck={false}
                    value={notebook.text}
                    onChange={(event) => setText(event.target.value)}
                  />
                )}
            </div>

            <footer className={styles.footer}>
              <p>
                {page === 'draw'
                  ? 'Paste text with Ctrl+V. Only you see the notebook.'
                  : 'Only you see the notebook. Every round starts a new one.'}
              </p>
              <Button
                variant="secondary"
                disabled={empty}
                onClick={download}
              >
                {page === 'draw' ? 'Save as image' : 'Save as text'}
              </Button>
            </footer>
          </motion.aside>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmClear}
        title="Clear the drawing?"
        confirmLabel="Clear it"
        onConfirm={() => {
          setMarks(() => [], true);
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      >
        Everything drawn on this sheet goes. Undo brings it back.
      </ConfirmDialog>
    </>
  );
}
