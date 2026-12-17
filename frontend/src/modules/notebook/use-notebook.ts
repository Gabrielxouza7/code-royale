/**
 * The notebook of one round, kept in the browser.
 */

// --- IMPORTS ---
import { readStored } from '../../shared/storage.ts';
import { removeStored } from '../../shared/storage.ts';
import { storedKeys } from '../../shared/storage.ts';
import { writeStored } from '../../shared/storage.ts';
import type { Notebook } from './notebook.types.ts';
import type { Mark } from './notebook.types.ts';
import { useCallback } from 'react';
import { useEffect } from 'react';
import { useRef } from 'react';
import { useState } from 'react';

// --- GLOBALS ---
const KEY_START = 'notebook:';

// how long changes settle before they are written down
const SAVE_DELAY_MS = 300;

// how many drawing changes can be undone
const UNDO_LIMIT = 50;

const EMPTY: Notebook = { marks: [], text: '' };

// --- CODE ---
/**
 * What the notebook exposes.
 */
export interface NotebookState {
  notebook: Notebook;
  // change the drawing; recorded changes can be undone
  setMarks: (change: (marks: Mark[]) => Mark[], record: boolean) => void;
  setText: (text: string) => void;
  undo: () => void;
  canUndo: boolean;
}

/**
 * Keep the notebook of one round: every round starts on a blank sheet.
 *
 * @param {string} roundKey Unique per room and round.
 *
 * @returns {NotebookState} The notebook and its setters.
 */
export function useNotebook(roundKey: string): NotebookState {

  const storageKey = KEY_START + roundKey;
  const [notebook, setNotebook] = useState<Notebook>(() => {
    const stored = readStored<Notebook>(storageKey);

    // anything else is from an older version of the notebook
    return Array.isArray(stored?.marks) && typeof stored.text === 'string'
      ? stored
      : EMPTY;
  });
  const [canUndo, setCanUndo] = useState(false);

  // the latest notebook and the drawings to go back to, for changes that
  // come faster than renders, like an eraser dragged across
  const latest = useRef(notebook);
  const history = useRef<Mark[][]>([]);
  const written = useRef(notebook);

  // write it down once changes settle; older rounds' sheets are thrown away
  useEffect(() => {

    if (notebook === written.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      for (const key of storedKeys(KEY_START)) {
        if (key !== storageKey) {
          removeStored(key);
        }
      }

      writeStored(storageKey, notebook);
      written.current = notebook;
    }, SAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [notebook, storageKey]);

  /**
   * Show a new notebook, and remember it as the latest.
   *
   * @param {Notebook} next The notebook.
   *
   * @returns {void}
   */
  const show = useCallback((next: Notebook) => {
    latest.current = next;
    setNotebook(next);
  }, []);

  const setMarks = useCallback((
    change: (marks: Mark[]) => Mark[],
    record: boolean,
  ) => {
    const current = latest.current;
    const marks = change(current.marks);

    if (marks === current.marks) {
      return;
    }

    if (record) {
      history.current = [
        ...history.current.slice(-UNDO_LIMIT + 1),
        current.marks,
      ];
      setCanUndo(true);
    }

    show({ ...current, marks });
  }, [show]);

  const setText = useCallback((text: string) => {
    show({ ...latest.current, text });
  }, [show]);

  const undo = useCallback(() => {
    const previous = history.current.at(-1);

    if (!previous) {
      return;
    }

    history.current = history.current.slice(0, -1);
    setCanUndo(history.current.length > 0);
    show({ ...latest.current, marks: previous });
  }, [show]);

  return { notebook, setMarks, setText, undo, canUndo };
}
