/**
 * The sheet to draw on: a pen, a marker, text and an eraser, by mouse,
 * finger or stylus; blocks of text are moved by their grip and resized by
 * their corner.
 */

// --- IMPORTS ---
import type { Mark } from './notebook.types.ts';
import type { NotebookTool } from './notebook.types.ts';
import type { Stroke } from './notebook.types.ts';
import type { StrokePoint } from './notebook.types.ts';
import type { TextNote } from './notebook.types.ts';
import { GRID } from './notebook.utils.ts';
import { lineBaseline } from './notebook.utils.ts';
import { moveNote } from './notebook.utils.ts';
import { newNote } from './notebook.utils.ts';
import { noteLines } from './notebook.utils.ts';
import { resizeNote } from './notebook.utils.ts';
import { SHEET } from './notebook.utils.ts';
import { strokePath } from './notebook.utils.ts';
import { textBox } from './notebook.utils.ts';
import { toPoint } from './notebook.utils.ts';
import { touches } from './notebook.utils.ts';
import styles from './sketch-pad.module.css';
import { TextEditor } from './text-editor.tsx';
import { measureText } from './text-measure.ts';
import { memo } from 'react';
import { useRef } from 'react';
import { useState } from 'react';
import type { PointerEvent } from 'react';

// --- CODE ---
/**
 * The parts of a pointer event a point is made of.
 */
interface PointerPosition {
  clientX: number;
  clientY: number;
  pressure: number;
}

/**
 * Props of the sketch pad.
 */
export interface SketchPadProps {
  marks: Mark[];
  tool: NotebookTool;
  color: string;
  onChange: (change: (marks: Mark[]) => Mark[], record: boolean) => void;
}

/**
 * A block of text being moved by its grip or resized by its corner.
 */
interface Drag {
  kind: 'move' | 'resize';
  index: number;
  // the block and the pointer when the drag started
  start: TextNote;
  from: StrokePoint;
  moved: boolean;
}

/**
 * A block of text being typed: a new one, or one on the sheet.
 */
interface Editing {
  // its place in the drawing, null for a new one
  index: number | null;
  note: TextNote;
}

/**
 * Render the sheet and draw on it.
 *
 * @param {SketchPadProps} props The drawing, the tool and how to change it.
 *
 * @returns {JSX.Element} The sheet.
 */
export function SketchPad({ marks, tool, color, onChange }: SketchPadProps) {

  const svg = useRef<SVGSVGElement>(null);
  const [drawing, setDrawing] = useState<Stroke | null>(null);
  const drag = useRef<Drag | null>(null);

  // the block being typed, also in a ref: it is finished from events that
  // come before the next render, like the text box losing focus
  const [editing, setEditing] = useState<Editing | null>(null);
  const editingRef = useRef<Editing | null>(null);

  // whether the eraser removed something since it touched the sheet
  const erased = useRef(false);

  /**
   * Start, change or stop typing a block of text.
   *
   * @param {Editing | null} next The block being typed, null for none.
   *
   * @returns {void}
   */
  function edit(next: Editing | null): void {
    editingRef.current = next;
    setEditing(next);
  }

  /**
   * Finish typing: the block goes on the sheet, or away when left empty.
   *
   * @returns {void}
   */
  function finishEditing(): void {

    const current = editingRef.current;

    if (!current) {
      return;
    }

    edit(null);

    const note = { ...current.note, text: current.note.text.trimEnd() };
    const { index } = current;

    if (index === null) {
      if (note.text !== '') {
        onChange((items) => [...items, note], true);
      }
      return;
    }

    onChange((items) => {
      const before = items[index];

      if (before?.tool === 'text' && before.text === note.text) {
        return items;
      }

      return note.text === ''
        ? items.filter((_, item) => item !== index)
        : items.map((item, place) => (place === index ? note : item));
    }, true);
  }

  /**
   * Where a pointer is, in sheet units.
   *
   * @param {PointerPosition} event Where it is on screen, and its pressure.
   *
   * @returns {StrokePoint} The point and its pressure.
   */
  function pointOf(event: PointerPosition): StrokePoint {

    // the svg's own mapping from the screen to the sheet: it knows the
    // scale and the viewbox, so every corner lands right
    const matrix = svg.current?.getScreenCTM()?.inverse();
    const point = new DOMPoint(event.clientX, event.clientY)
      .matrixTransform(matrix);

    return toPoint(point.x, point.y, event.pressure || 0.5);
  }

  /**
   * Remove the marks under the eraser; one drag is undone at once.
   *
   * @param {PointerEvent<SVGSVGElement>} event The pointer event.
   *
   * @returns {void}
   */
  function erase(event: PointerEvent<SVGSVGElement>): void {

    const point = pointOf(event);

    onChange((current) => {
      const kept = current.filter((mark) => {
        return !touches(mark, point, measureText);
      });

      if (kept.length === current.length) {
        return current;
      }

      erased.current = true;
      return kept;
    }, !erased.current);
  }

  /**
   * Type on the sheet: in the block clicked, or in a new one there.
   *
   * @param {StrokePoint} point Where the sheet was clicked.
   *
   * @returns {void}
   */
  function startTyping(point: StrokePoint): void {

    const index = marks.findIndex((mark) => {
      return mark.tool === 'text' && touches(mark, point, measureText);
    });
    const found = marks[index];

    if (found?.tool === 'text') {
      edit({ index, note: found });
      return;
    }

    // the first line on the grid's row that was clicked
    const row = Math.floor(point[1] / GRID) * GRID;

    edit({ index: null, note: newNote(point[0], row, color) });
  }

  /**
   * Start a stroke, erasing, typing, or moving or resizing a block.
   *
   * @param {PointerEvent<SVGSVGElement>} event The pointer event.
   *
   * @returns {void}
   */
  function handleDown(event: PointerEvent<SVGSVGElement>): void {

    // only the main button, or a finger or stylus; a click while typing
    // only finishes the typing
    if (event.button !== 0 || editingRef.current) {
      return;
    }

    const target = event.target as Element;
    const grip = target.getAttribute('data-grip');
    const corner = target.getAttribute('data-resize');
    const handle = grip ?? corner;
    const note = handle === null ? undefined : marks[Number(handle)];

    // a block taken by a handle: moved or resized, whatever the tool
    if (note?.tool === 'text') {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = {
        kind: grip === null ? 'resize' : 'move',
        index: Number(handle),
        start: note,
        from: pointOf(event),
        moved: false,
      };
      return;
    }

    if (tool === 'text') {
      // the box gets the focus once the click is over
      event.preventDefault();
      startTyping(pointOf(event));
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    if (tool === 'eraser') {
      erased.current = false;
      erase(event);
      return;
    }

    setDrawing({
      tool,
      color,
      points: [pointOf(event)],
      pressure: event.pointerType === 'pen',
    });
  }

  /**
   * Extend the stroke, keep erasing, or keep moving or resizing.
   *
   * @param {PointerEvent<SVGSVGElement>} event The pointer event.
   *
   * @returns {void}
   */
  function handleMove(event: PointerEvent<SVGSVGElement>): void {

    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    if (drag.current) {
      reshape(drag.current, pointOf(event));
      return;
    }

    if (tool === 'eraser') {
      erase(event);
      return;
    }

    // every point the browser coalesced since the last event, for smooth
    // lines on fast moves
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const points = (events.length > 0 ? events : [event.nativeEvent])
      .map(pointOf);

    setDrawing((current) => {
      return current
        ? { ...current, points: [...current.points, ...points] }
        : null;
    });
  }

  /**
   * Move or resize the block being dragged; one drag is undone at once.
   *
   * @param {Drag} current The drag.
   * @param {StrokePoint} point Where the pointer is.
   *
   * @returns {void}
   */
  function reshape(current: Drag, point: StrokePoint): void {

    const { start, from } = current;
    let next: TextNote;

    if (current.kind === 'move') {
      next = moveNote(
        start,
        start.x + point[0] - from[0],
        start.y + point[1] - from[1],
      );
    } else {

      // the corner pulled away grows the block, by how far it went
      const box = textBox(start, measureText);
      const grow = (
        (box.width + point[0] - from[0]) / Math.max(box.width, 1)
        + (box.height + point[1] - from[1]) / Math.max(box.height, 1)
      ) / 2;

      next = resizeNote(start, start.size * grow);
    }

    onChange((items) => {
      return items.map((item, index) => {
        return index === current.index ? next : item;
      });
    }, !current.moved);

    current.moved = true;
  }

  /**
   * Finish the stroke and add it to the drawing.
   *
   * @returns {void}
   */
  function handleUp(): void {

    drag.current = null;

    if (drawing) {
      const done = drawing;
      onChange((current) => [...current, done], true);
    }

    setDrawing(null);
  }

  return (
    <div className={styles.sheet}>
      <svg
        ref={svg}
        className={styles.pad}
        viewBox={`0 0 ${SHEET.width} ${SHEET.height}`}
        data-tool={tool}
        role="img"
        aria-label="Your drawing"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      >
        {marks.map((mark, index) => {

          if (mark.tool !== 'text') {
            return <StrokeShape key={index} stroke={mark} />;
          }

          // the block being typed shows in its text box instead
          return editing?.index === index
            ? null
            : <TextShape key={index} note={mark} index={index} />;
        })}
        {drawing && <StrokeShape stroke={drawing} drawing />}
      </svg>

      {editing && (
        <TextEditor
          note={editing.note}
          onChange={(text) => edit({
            ...editing,
            note: { ...editing.note, text },
          })}
          onDone={finishEditing}
        />
      )}
    </div>
  );
}

/**
 * Props of one stroke's shape.
 */
interface StrokeShapeProps {
  stroke: Stroke;
  // still being drawn: its end follows the pen
  drawing?: boolean;
}

/**
 * Render a stroke; finished ones are drawn once, not on every new point.
 *
 * @param {StrokeShapeProps} props The stroke.
 *
 * @returns {JSX.Element} The stroke's shape.
 */
const StrokeShape = memo(function StrokeShape({
  stroke,
  drawing = false,
}: StrokeShapeProps) {

  return (
    <path
      d={strokePath(stroke, !drawing)}
      fill={stroke.color}
      opacity={stroke.tool === 'marker' ? 0.45 : 1}
    />
  );
});

/**
 * Props of a block of text's shape.
 */
interface TextShapeProps {
  note: TextNote;
  // its place in the drawing, for its handles
  index: number;
}

/**
 * Render a block of text on the grid's lines, with a grip to move it and
 * a corner to resize it.
 *
 * @param {TextShapeProps} props The block of text.
 *
 * @returns {JSX.Element} The block's shape.
 */
const TextShape = memo(function TextShape({ note, index }: TextShapeProps) {

  const lines = noteLines(note, measureText);
  const box = textBox(note, measureText);

  return (
    <g>
      <rect
        className={styles.grip}
        data-grip={index}
        x={note.x - 18}
        y={note.y + 4}
        width={12}
        height={Math.max(Math.min(box.height - 8, 40), 12)}
        rx={4}
      >
        <title>Drag to move</title>
      </rect>
      <rect
        className={styles.corner}
        data-resize={index}
        x={box.x + box.width + 2}
        y={box.y + box.height - 8}
        width={12}
        height={12}
        rx={3}
      >
        <title>Drag to resize</title>
      </rect>
      <text
        className={styles.text}
        x={note.x}
        y={note.y}
        fill={note.color}
        fontSize={note.size}
      >
        {lines.map((line, row) => (
          <tspan key={row} x={note.x} y={lineBaseline(note, row)}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
});
