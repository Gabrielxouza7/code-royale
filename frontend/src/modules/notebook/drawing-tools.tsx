/**
 * The drawing's tools: pen, marker, text, eraser, the colors, paste, undo
 * and clear.
 */

// --- IMPORTS ---
import styles from './drawing-tools.module.css';
import type { NotebookTool } from './notebook.types.ts';
import { PEN_COLORS } from './notebook.utils.ts';
import type { ReactNode } from 'react';

// --- GLOBALS ---
// the color names read out for each of the pen's colors
const COLOR_NAMES = ['Black', 'Red', 'Blue', 'Green'];

// a small hand-drawn icon per tool
const ICONS: Record<NotebookTool | 'paste' | 'undo' | 'clear', ReactNode> = {
  pen: <path d="M4 20l1.5-5L16 4.5l3.5 3.5L9 18.5zM14 6.5l3.5 3.5" />,
  marker: (
    <path d="M5 19h6M7 17l-2-2 9-9 4 4-9 9zM13 7l4 4M4 21h16" />
  ),
  text: <path d="M5 6V4h14v2M12 4v16M9 20h6" />,
  eraser: <path d="M8 20h12M4 15l9-9 6 6-8 8H8zM9 10l6 6" />,
  paste: (
    <path d="M9 4h6v3H9zM9 5.5H6v15h12v-15h-3M9 12h6M9 16h4" />
  ),
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  clear: (
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  ),
};

// --- CODE ---
/**
 * Props of the drawing tools.
 */
export interface DrawingToolsProps {
  tool: NotebookTool;
  color: string;
  canUndo: boolean;
  canClear: boolean;
  onTool: (tool: NotebookTool) => void;
  onColor: (color: string) => void;
  onPaste: () => void;
  onUndo: () => void;
  onClear: () => void;
}

/**
 * Render the tools above the sheet.
 *
 * @param {DrawingToolsProps} props The tool and color in hand, and actions.
 *
 * @returns {JSX.Element} The tools.
 */
export function DrawingTools({
  tool,
  color,
  canUndo,
  canClear,
  onTool,
  onColor,
  onPaste,
  onUndo,
  onClear,
}: DrawingToolsProps) {

  return (
    <div className={styles.tools} role="toolbar" aria-label="Drawing tools">
      <div className={styles.group}>
        {(['pen', 'marker', 'text', 'eraser'] as const).map((item) => (
          <ToolButton
            key={item}
            label={item[0]?.toUpperCase() + item.slice(1)}
            icon={ICONS[item]}
            pressed={tool === item}
            onClick={() => onTool(item)}
          />
        ))}
      </div>

      <div
        className={styles.group}
        data-hidden={tool !== 'pen' && tool !== 'text'}
      >
        {PEN_COLORS.map((item, index) => (
          <button
            key={item}
            type="button"
            className={styles.swatch}
            style={{ background: item }}
            aria-label={COLOR_NAMES[index]}
            aria-pressed={color === item}
            onClick={() => onColor(item)}
          />
        ))}
      </div>

      <div className={styles.group}>
        <ToolButton
          label="Paste text"
          icon={ICONS.paste}
          onClick={onPaste}
        />
        <ToolButton
          label="Undo"
          icon={ICONS.undo}
          disabled={!canUndo}
          onClick={onUndo}
        />
        <ToolButton
          label="Clear the drawing"
          icon={ICONS.clear}
          disabled={!canClear}
          onClick={onClear}
        />
      </div>
    </div>
  );
}

/**
 * Props of one tool's button.
 */
interface ToolButtonProps {
  label: string;
  icon: ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Render a square button with a tool's icon.
 *
 * @param {ToolButtonProps} props The tool's name, icon and state.
 *
 * @returns {JSX.Element} The button.
 */
function ToolButton({
  label,
  icon,
  pressed,
  disabled,
  onClick,
}: ToolButtonProps) {

  return (
    <button
      type="button"
      className={styles.tool}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
    </button>
  );
}
