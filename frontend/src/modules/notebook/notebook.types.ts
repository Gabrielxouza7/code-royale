/**
 * Types of the notebook: a player's own sheet for one round.
 */

// --- CODE ---
/**
 * A point of a stroke, in sheet units: x, y and the pen's pressure.
 */
export type StrokePoint = [number, number, number];

/**
 * What draws on the sheet.
 */
export type NotebookTool = 'pen' | 'marker' | 'text' | 'eraser';

/**
 * One line drawn without lifting the pen.
 */
export interface Stroke {
  tool: 'pen' | 'marker';
  color: string;
  points: StrokePoint[];
  // drawn with a real pressure, like a stylus; a mouse or finger fakes it
  pressure: boolean;
}

/**
 * A block of text put on the sheet, like a pasted statement.
 */
export interface TextNote {
  tool: 'text';
  // its top left corner, in sheet units
  x: number;
  y: number;
  // how wide the lines can be and how big the letters are, in sheet
  // units: resizing scales both, so the lines break at the same words
  width: number;
  size: number;
  text: string;
  color: string;
}

/**
 * Anything on the drawing: a stroke or a block of text.
 */
export type Mark = Stroke | TextNote;

/**
 * Everything on the sheet: the drawing and the written notes.
 */
export interface Notebook {
  marks: Mark[];
  text: string;
}
