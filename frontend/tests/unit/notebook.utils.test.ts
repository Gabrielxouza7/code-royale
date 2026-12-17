/**
 * Unit tests for the notebook's drawing helpers.
 */

// --- IMPORTS ---
import type { Stroke } from '../../src/modules/notebook/notebook.types.ts';
import type {
  TextNote,
} from '../../src/modules/notebook/notebook.types.ts';
import { moveNote } from '../../src/modules/notebook/notebook.utils.ts';
import { newNote } from '../../src/modules/notebook/notebook.utils.ts';
import { noteLines } from '../../src/modules/notebook/notebook.utils.ts';
import { placeText } from '../../src/modules/notebook/notebook.utils.ts';
import { resizeNote } from '../../src/modules/notebook/notebook.utils.ts';
import { SHEET } from '../../src/modules/notebook/notebook.utils.ts';
import { strokePath } from '../../src/modules/notebook/notebook.utils.ts';
import { textBox } from '../../src/modules/notebook/notebook.utils.ts';
import { toPoint } from '../../src/modules/notebook/notebook.utils.ts';
import { touches } from '../../src/modules/notebook/notebook.utils.ts';
import { wrapText } from '../../src/modules/notebook/notebook.utils.ts';
import { describe } from 'vitest';
import { expect } from 'vitest';
import { it } from 'vitest';

// --- GLOBALS ---
const LINE: Stroke = {
  tool: 'pen',
  color: '#1a1a1a',
  points: [[10, 10, 0.5], [60, 10, 0.5], [110, 10, 0.5]],
  pressure: false,
};

// every character 10 units wide, like a monospaced hand
const measure = (text: string) => text.length * 10;

const NOTE: TextNote = {
  tool: 'text',
  x: 24,
  y: 48,
  width: 552,
  size: 24,
  text: 'Read N and print it',
  color: '#1a1a1a',
};

// --- TESTS ---
describe('strokePath', () => {

  it('draws a closed outline around the points', () => {
    const path = strokePath(LINE);

    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });

  it('draws nothing for a stroke with no points', () => {
    expect(strokePath({ ...LINE, points: [] })).toBe('');
  });
});

describe('touches', () => {

  it('catches a stroke near the eraser and misses one far away', () => {
    expect(touches(LINE, [60, 20, 0.5], measure)).toBe(true);
    expect(touches(LINE, [60, 80, 0.5], measure)).toBe(false);
  });

  it('reaches further for the wider marker', () => {
    const marker: Stroke = { ...LINE, tool: 'marker' };

    expect(touches(LINE, [60, 30, 0.5], measure)).toBe(false);
    expect(touches(marker, [60, 30, 0.5], measure)).toBe(true);
  });
});

describe('text on the sheet', () => {

  it('wraps at spaces, keeping the line breaks', () => {
    expect(wrapText('one two three\nfour', 80, measure))
      .toEqual(['one two', 'three', 'four']);
  });

  it('cuts a word wider than the line', () => {
    expect(wrapText('abcdefghij', 40, measure))
      .toEqual(['abcd', 'efgh', 'ij']);
  });

  it('puts new text under what is on the sheet', () => {
    const first = placeText([], 'first', '#1a1a1a', measure);
    const second = placeText([first], 'second', '#1a1a1a', measure);

    expect(first.y).toBe(24);
    expect(second.y).toBeGreaterThan(first.y);
    expect(second.y % 24).toBe(0);
  });

  it('starts over at the top once the sheet is full', () => {
    const low = { ...NOTE, y: SHEET.height - 30 };

    expect(placeText([low], 'more', '#1a1a1a', measure).y).toBe(24);
  });

  it('erases a block of text by touching any of it', () => {
    expect(touches(NOTE, [100, 60, 0.5], measure)).toBe(true);
    expect(touches(NOTE, [400, 60, 0.5], measure)).toBe(false);
  });

  it('resizes a block keeping its lines, within limits', () => {
    const narrow = { ...NOTE, width: 120, text: 'one two three four' };
    const bigger = resizeNote(narrow, 48);

    expect(bigger.width).toBe(240);
    expect(noteLines(bigger, measure)).toEqual(noteLines(narrow, measure));
    expect(textBox(bigger, measure).height)
      .toBe(textBox(narrow, measure).height * 2);
    expect(resizeNote(NOTE, 1).size).toBe(12);
    expect(resizeNote(NOTE, 500).size).toBe(72);
  });

  it('starts a typed block where clicked, as wide as the sheet allows', () => {
    const note = newNote(300, 96, '#e5383b');

    expect(note).toMatchObject({ x: 300, y: 96, text: '', size: 24 });
    expect(note.x + note.width).toBe(SHEET.width - 24);
    expect(newNote(590, 96, '#1a1a1a').width).toBeGreaterThanOrEqual(120);
  });

  it('keeps a moved block on the sheet', () => {
    const moved = moveNote(NOTE, -50, 99999);

    expect(moved.x).toBe(24);
    expect(moved.y).toBeLessThan(SHEET.height);
  });
});

describe('toPoint', () => {

  it('rounds the point to keep the stored notebook small', () => {
    expect(toPoint(10.1234, 20.5678, 0.33333)).toEqual([10.1, 20.6, 0.33]);
  });
});
