/**
 * Saving a copy of the notebook: the drawing as an image, the notes as
 * text.
 */

// --- IMPORTS ---
import type { Mark } from './notebook.types.ts';
import { GRID } from './notebook.utils.ts';
import { lineBaseline } from './notebook.utils.ts';
import { noteLines } from './notebook.utils.ts';
import { SHEET } from './notebook.utils.ts';
import { strokePath } from './notebook.utils.ts';
import { measureText } from './text-measure.ts';

// --- GLOBALS ---
// the image is drawn this many times bigger than the sheet, to stay sharp
const SCALE = 2;

// room above the sheet for the challenge's title
const HEADER = 56;

// --- CODE ---
/**
 * Download the drawing as a png, on grid paper, under the challenge title.
 *
 * @param {Mark[]} marks What was drawn and put on the sheet.
 * @param {string} title The challenge's title.
 * @param {string} name The file's name, without the extension.
 *
 * @returns {Promise<void>} Resolves once the download started.
 */
export async function downloadDrawing(
  marks: Mark[],
  title: string,
  name: string,
): Promise<void> {

  const canvas = document.createElement('canvas');
  canvas.width = SHEET.width * SCALE;
  canvas.height = (SHEET.height + HEADER) * SCALE;

  const context = canvas.getContext('2d');

  if (!context) {
    return;
  }

  context.scale(SCALE, SCALE);
  paintPaper(context, title);

  // the sheet itself, under the header
  context.translate(0, HEADER);

  context.textBaseline = 'alphabetic';

  for (const mark of marks) {
    context.globalAlpha = mark.tool === 'marker' ? 0.45 : 1;
    context.fillStyle = mark.color;

    // text on the grid's lines, as the sheet shows it
    if (mark.tool === 'text') {
      context.font = `${mark.size}px "Patrick Hand", "Comic Sans MS"`;

      noteLines(mark, measureText).forEach((line, row) => {
        context.fillText(line, mark.x, lineBaseline(mark, row));
      });
      continue;
    }

    context.fill(new Path2D(strokePath(mark)));
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });

  if (blob) {
    save(blob, `${name}.png`);
  }
}

/**
 * Paint the paper: its color, the grid and the title on top.
 *
 * @param {CanvasRenderingContext2D} context Where to paint.
 * @param {string} title The challenge's title.
 *
 * @returns {void}
 */
function paintPaper(context: CanvasRenderingContext2D, title: string): void {

  const height = SHEET.height + HEADER;

  context.fillStyle = '#fffdf6';
  context.fillRect(0, 0, SHEET.width, height);

  context.strokeStyle = 'rgba(26, 26, 26, 0.07)';
  context.lineWidth = 1;

  for (let x = GRID; x < SHEET.width; x += GRID) {
    context.beginPath();
    context.moveTo(x, HEADER);
    context.lineTo(x, height);
    context.stroke();
  }

  for (let y = HEADER + GRID; y < height; y += GRID) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(SHEET.width, y);
    context.stroke();
  }

  context.fillStyle = '#1a1a1a';
  context.font = '28px "Patrick Hand", "Comic Sans MS", cursive';
  context.textBaseline = 'middle';
  context.fillText(title, 20, HEADER / 2, SHEET.width - 40);
}

/**
 * Download the written notes as a text file, under the challenge title.
 *
 * @param {string} text The notes.
 * @param {string} title The challenge's title.
 * @param {string} name The file's name, without the extension.
 *
 * @returns {void}
 */
export function downloadText(text: string, title: string, name: string): void {

  const content = `${title}\n${'='.repeat(title.length)}\n\n${text.trim()}\n`;

  save(new Blob([content], { type: 'text/plain' }), `${name}.txt`);
}

/**
 * Hand a file to the browser to download.
 *
 * @param {Blob} blob The file's content.
 * @param {string} fileName Its name.
 *
 * @returns {void}
 */
function save(blob: Blob, fileName: string): void {

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();

  // the download has started by the next tick: the url can go
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
