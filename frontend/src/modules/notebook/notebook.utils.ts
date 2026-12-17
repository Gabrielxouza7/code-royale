/**
 * The sheet's size, and how strokes are drawn and erased on it.
 */

// --- IMPORTS ---
import type { Mark } from './notebook.types.ts';
import type { Stroke } from './notebook.types.ts';
import type { StrokePoint } from './notebook.types.ts';
import type { TextNote } from './notebook.types.ts';
import { getStroke } from 'perfect-freehand';

// --- GLOBALS ---
// the sheet, in its own units: it scales to fit any screen
export const SHEET = { width: 600, height: 840 };

// the side of a square of the grid printed on the sheet
export const GRID = 24;

// the colors of the pen, and the marker's
export const PEN_COLORS = ['#1a1a1a', '#e5383b', '#2f6fd0', '#2e9d57'];
export const MARKER_COLOR = '#ffd54a';

// how thick each tool draws, in sheet units
const SIZES = { pen: 4, marker: 22 };

// how far around the eraser a stroke is caught, in sheet units
const ERASER_REACH = 10;

// text on the sheet: the handwriting, one line per square of the grid
export const TEXT_SIZE = 24;
export const TEXT_FONT = `${TEXT_SIZE}px "Patrick Hand", "Comic Sans MS"`;
export const LINE_HEIGHT = GRID;

// the margin text keeps from the sheet's edges, and the most it can hold
const MARGIN = GRID;
export const MAX_TEXT_LENGTH = 4000;

// how small and how big a block of text can be resized to
const MIN_SIZE = 12;
const MAX_SIZE = 72;

// the narrowest a new block of text starts
const MIN_WIDTH = GRID * 5;

/**
 * How wide a line of text is, in sheet units.
 */
export type Measure = (text: string) => number;

// --- CODE ---
/**
 * Draw a stroke's outline as an svg path.
 *
 * @param {Stroke} stroke The stroke.
 * @param {boolean} done False while it is still being drawn.
 *
 * @returns {string} The path's data, empty for a stroke with no points.
 */
export function strokePath(stroke: Stroke, done = true): string {

  const outline = getStroke(stroke.points, {
    size: SIZES[stroke.tool],
    thinning: stroke.tool === 'pen' ? 0.6 : 0,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: !stroke.pressure,
    last: done,
  });

  return toPathData(outline);
}

/**
 * Turn an outline into smooth svg path data, through the midpoints.
 *
 * @param {number[][]} outline The outline's points.
 *
 * @returns {string} The path's data.
 */
function toPathData(outline: number[][]): string {

  const count = outline.length;

  if (count < 2) {
    return '';
  }

  const [first] = outline;
  const parts = [`M ${fixed(first?.[0])} ${fixed(first?.[1])} Q`];

  for (let index = 0; index < count; index++) {
    const [x0, y0] = outline[index] ?? [];
    const [x1, y1] = outline[(index + 1) % count] ?? [];

    parts.push(
      `${fixed(x0)} ${fixed(y0)}`,
      `${fixed(((x0 ?? 0) + (x1 ?? 0)) / 2)}`,
      `${fixed(((y0 ?? 0) + (y1 ?? 0)) / 2)}`,
    );
  }

  parts.push('Z');

  return parts.join(' ');
}

/**
 * Round a coordinate to two decimals, for shorter paths.
 *
 * @param {number | undefined} value The coordinate.
 *
 * @returns {string} The coordinate, as text.
 */
function fixed(value: number | undefined): string {
  return (value ?? 0).toFixed(2);
}

/**
 * Tell whether the eraser, at a point, touches a mark.
 *
 * @param {Mark} mark A stroke or a block of text.
 * @param {StrokePoint} point Where the eraser is.
 * @param {Measure} measure How wide a line of text is.
 *
 * @returns {boolean} True when the mark is within reach.
 */
export function touches(
  mark: Mark,
  point: StrokePoint,
  measure: Measure,
): boolean {

  const [x, y] = point;

  if (mark.tool === 'text') {
    const box = textBox(mark, measure);

    return x >= box.x - ERASER_REACH && x <= box.x + box.width + ERASER_REACH
      && y >= box.y - ERASER_REACH && y <= box.y + box.height + ERASER_REACH;
  }

  const reach = SIZES[mark.tool] / 2 + ERASER_REACH;

  return mark.points.some(([pointX, pointY]) => {
    return Math.hypot(pointX - x, pointY - y) <= reach;
  });
}

/**
 * Break text into lines that fit a width, at spaces when possible.
 *
 * @param {string} text The text; its own line breaks are kept.
 * @param {number} width The widest a line can be.
 * @param {Measure} measure How wide a line of text is.
 *
 * @returns {string[]} The lines.
 */
export function wrapText(
  text: string,
  width: number,
  measure: Measure,
): string[] {

  const lines: string[] = [];

  for (const paragraph of text.replace(/\t/g, '  ').split(/\r?\n/)) {
    let line = '';

    for (const word of paragraph.split(' ')) {
      const candidate = line === '' ? word : `${line} ${word}`;

      if (measure(candidate) <= width) {
        line = candidate;
        continue;
      }

      if (line !== '') {
        lines.push(line);
      }

      // a word wider than the line is cut where it no longer fits
      line = word;

      while (measure(line) > width && line.length > 1) {
        let cut = line.length - 1;

        while (cut > 1 && measure(line.slice(0, cut)) > width) {
          cut--;
        }

        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }

    lines.push(line);
  }

  return lines;
}

/**
 * How much bigger a block of text is than the usual handwriting.
 *
 * @param {TextNote} note The block of text.
 *
 * @returns {number} The scale, 1 at the usual size.
 */
export function noteScale(note: TextNote): number {
  return note.size / TEXT_SIZE;
}

/**
 * The lines of a block of text, wrapped to its width.
 *
 * @param {TextNote} note The block of text.
 * @param {Measure} measure How wide a line is in the usual handwriting.
 *
 * @returns {string[]} The lines.
 */
export function noteLines(note: TextNote, measure: Measure): string[] {
  return wrapText(note.text, note.width / noteScale(note), measure);
}

/**
 * Where a line of a block of text sits: on a line of the grid, scaled.
 *
 * @param {TextNote} note The block of text.
 * @param {number} row The line, from 0.
 *
 * @returns {number} The line's baseline, in sheet units.
 */
export function lineBaseline(note: TextNote, row: number): number {
  return note.y + ((row + 1) * LINE_HEIGHT - 5) * noteScale(note);
}

/**
 * The box a block of text takes on the sheet.
 *
 * @param {TextNote} note The block of text.
 * @param {Measure} measure How wide a line of text is.
 *
 * @returns {object} Its corner, width and height, in sheet units.
 */
export function textBox(note: TextNote, measure: Measure) {

  const lines = noteLines(note, measure);
  const scale = noteScale(note);

  return {
    x: note.x,
    y: note.y,
    width: Math.max(0, ...lines.map(measure)) * scale,
    height: lines.length * LINE_HEIGHT * scale,
  };
}

/**
 * A new block of text, put under everything already on the sheet, like
 * the next lines of a notebook; back at the top once the sheet is full.
 *
 * @param {Mark[]} marks What is on the sheet.
 * @param {string} text The text.
 * @param {string} color Its color.
 * @param {Measure} measure How wide a line of text is.
 *
 * @returns {TextNote} The block of text.
 */
export function placeText(
  marks: Mark[],
  text: string,
  color: string,
  measure: Measure,
): TextNote {

  const bottom = Math.max(0, ...marks.map((mark) => {
    return mark.tool === 'text'
      ? textBox(mark, measure).y + textBox(mark, measure).height
      : Math.max(...mark.points.map(([, y]) => y));
  }));

  // on the next free line of the grid
  const y = Math.ceil((bottom + GRID / 2) / GRID) * GRID;

  return {
    ...newNote(MARGIN, 0, color),
    y: y + LINE_HEIGHT * 2 > SHEET.height ? MARGIN : Math.max(y, MARGIN),
    text: text.trim().slice(0, MAX_TEXT_LENGTH),
  };
}

/**
 * An empty block of text, to type in where the sheet was clicked.
 *
 * @param {number} x Where its left edge goes.
 * @param {number} y Where its first line goes.
 * @param {string} color Its color.
 *
 * @returns {TextNote} The block of text, as wide as the sheet allows.
 */
export function newNote(x: number, y: number, color: string): TextNote {

  const left = Math.round(Math.min(x, SHEET.width - MARGIN - MIN_WIDTH));

  return {
    tool: 'text',
    x: Math.max(left, MARGIN),
    y: Math.round(Math.max(y, 0)),
    width: SHEET.width - MARGIN - Math.max(left, MARGIN),
    size: TEXT_SIZE,
    text: '',
    color,
  };
}

/**
 * Resize a block of text: its letters and its width grow together, so
 * its lines break at the same words.
 *
 * @param {TextNote} note The block of text.
 * @param {number} size The size its letters should be.
 *
 * @returns {TextNote} The block, resized.
 */
export function resizeNote(note: TextNote, size: number): TextNote {

  const next = Math.min(Math.max(size, MIN_SIZE), MAX_SIZE);

  return {
    ...note,
    size: Math.round(next * 10) / 10,
    width: Math.round(note.width * (next / note.size)),
  };
}

/**
 * Move a block of text, keeping its corner on the sheet.
 *
 * @param {TextNote} note The block of text.
 * @param {number} x Where its left edge goes.
 * @param {number} y Where its top goes.
 *
 * @returns {TextNote} The block, moved.
 */
export function moveNote(note: TextNote, x: number, y: number): TextNote {

  return {
    ...note,
    x: Math.round(Math.min(Math.max(x, MARGIN), SHEET.width - MARGIN * 2)),
    y: Math.round(Math.min(Math.max(y, 0), SHEET.height - LINE_HEIGHT)),
  };
}

/**
 * A point of a stroke, rounded to keep the stored notebook small.
 *
 * @param {number} x Across the sheet.
 * @param {number} y Down the sheet.
 * @param {number} pressure The pen's pressure, 0 to 1.
 *
 * @returns {StrokePoint} The point.
 */
export function toPoint(x: number, y: number, pressure: number): StrokePoint {

  return [
    Math.round(x * 10) / 10,
    Math.round(y * 10) / 10,
    Math.round(pressure * 100) / 100,
  ];
}
