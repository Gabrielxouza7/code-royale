/**
 * How wide text is in the notebook's handwriting, measured the way the
 * browser draws it.
 */

// --- IMPORTS ---
import { TEXT_FONT } from './notebook.utils.ts';

// --- GLOBALS ---
let context: CanvasRenderingContext2D | null = null;

// --- CODE ---
/**
 * Measure a line of text in the notebook's handwriting.
 *
 * @param {string} text The line.
 *
 * @returns {number} Its width, in sheet units.
 */
export function measureText(text: string): number {

  context ??= document.createElement('canvas').getContext('2d');

  if (!context) {
    return text.length * 8;
  }

  context.font = TEXT_FONT;

  return context.measureText(text).width;
}
