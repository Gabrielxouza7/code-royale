/**
 * Step two: the statement, next to how players will see it.
 */

// --- IMPORTS ---
import { Button } from '../../components/button/button.tsx';
import { TextArea } from '../../components/text-area/text-area.tsx';
import { Problem } from '../game/problem.tsx';
import type { StepProps } from './creator.types.ts';
import { LIMITS } from './creator.utils.ts';
import { toPreviewChallenge } from './creator.utils.ts';
import styles from './step-statement.module.css';
import step from './step.module.css';

// --- GLOBALS ---
// a shape to fill in, for whoever does not know where to start
const OUTLINE = [
  'Read N and then N integers.',
  '',
  'Print the largest of them.',
  '',
  'Constraints: 1 ≤ N ≤ 1000, every integer between -10^9 and 10^9',
].join('\n');

// --- CODE ---
/**
 * Render the second step.
 *
 * @param {StepProps} props The draft and how to change it.
 *
 * @returns {JSX.Element} The step.
 */
export function StepStatement({ draft, update }: StepProps) {

  return (
    <section className={step.step}>
      <header className={step.heading}>
        <h2 className={step.title}>Tell the story</h2>
        <p className={step.lead}>
          Say what the program reads, what it prints and the limits. On the
          right, the sheet players will get.
        </p>
      </header>

      <div className={step.columns}>
        <div className={styles.editor}>
          <TextArea
            label="Statement"
            hint="Plain text: line breaks are kept."
            placeholder={OUTLINE}
            rows={14}
            maxLength={LIMITS.description.max}
            value={draft.description}
            onChange={(event) => {
              const description = event.target.value;
              update((current) => ({ ...current, description }));
            }}
          />
          <div className={styles.tools}>
            {draft.description.trim() === '' && (
              <Button
                variant="secondary"
                onClick={() => update((current) => ({
                  ...current,
                  description: OUTLINE,
                }))}
              >
                Start from an outline
              </Button>
            )}
            <span className={styles.count}>
              {draft.description.length} / {LIMITS.description.max}
            </span>
          </div>
        </div>

        <div className={styles.preview} aria-label="Preview">
          <span className={styles.tape}>Preview</span>
          <Problem challenge={toPreviewChallenge(draft)} />
        </div>
      </div>
    </section>
  );
}
