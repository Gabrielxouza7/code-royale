/**
 * Step four: the inputs, and a run of the solution that fills the outputs.
 */

// --- IMPORTS ---
import { Button } from '../../components/button/button.tsx';
import { Scribble } from '../../components/scribble/scribble.tsx';
import { Stamp } from '../../components/stamp/stamp.tsx';
import { describeUnknownError } from '../../shared/errors.ts';
import { CaseCard } from './case-card.tsx';
import { runSolution } from './creator.api.ts';
import type { ChallengeDraft } from './creator.types.ts';
import type { DraftCase } from './creator.types.ts';
import type { StepProps } from './creator.types.ts';
import { LIMITS } from './creator.utils.ts';
import { allInputs } from './creator.utils.ts';
import { applyRuns } from './creator.utils.ts';
import { everyOutputReady } from './creator.utils.ts';
import { newCase } from './creator.utils.ts';
import styles from './step-cases.module.css';
import step from './step.module.css';
import confetti from 'canvas-confetti';
import { AnimatePresence } from 'motion/react';
import { useCallback } from 'react';
import { useState } from 'react';

// --- GLOBALS ---
const CONFETTI_COLORS = ['#ffd54a', '#f5a524', '#e5383b', '#3dbe6b'];

// --- CODE ---
/**
 * Which list a case belongs to.
 */
type CaseList = 'examples' | 'tests';

/**
 * Render the fourth step.
 *
 * @param {StepProps} props The draft and how to change it.
 *
 * @returns {JSX.Element} The step.
 */
export function StepCases({ draft, update }: StepProps) {

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stamp, setStamp] = useState<string | null>(null);
  const hideStamp = useCallback(() => setStamp(null), []);

  /**
   * Change one list of cases.
   *
   * @param {CaseList} list Which list.
   * @param {(cases: DraftCase[]) => DraftCase[]} change The change.
   *
   * @returns {void}
   */
  function changeList(
    list: CaseList,
    change: (cases: DraftCase[]) => DraftCase[],
  ): void {
    update((current) => ({ ...current, [list]: change(current[list]) }));
  }

  /**
   * Run the solution on every input, then fill in what it printed.
   *
   * @returns {Promise<void>}
   */
  async function handleRun(): Promise<void> {

    // the draft as it is now: what the outputs will belong to
    const ran: ChallengeDraft = draft;

    setRunning(true);
    setError(null);

    try {
      const runs = await runSolution(ran.language, ran.code, allInputs(ran));
      const filled = applyRuns(ran, runs);

      // edited while it ran: those outputs no longer belong to anything
      update((current) => sameRun(current, ran) ? filled : current);

      if (everyOutputReady(filled)) {
        setStamp('IT WORKS!');
        void confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
          colors: CONFETTI_COLORS,
          disableForReducedMotion: true,
        });
      }

    // the runner refused or is down: the inputs stay as they are
    } catch (reason) {
      setError(describeUnknownError(reason));
    } finally {
      setRunning(false);
    }
  }

  /**
   * Render one list of cases, with its add button.
   *
   * @param {CaseList} list Which list.
   * @param {string} name What one case is called, e.g. "Example".
   *
   * @returns {JSX.Element} The list.
   */
  function renderList(list: CaseList, name: string) {

    const cases = draft[list];
    const { min, max } = LIMITS[list];

    return (
      <>
        <ol className={styles.list}>
          <AnimatePresence initial={false}>
            {cases.map((item, index) => (
              <CaseCard
                key={item.key}
                label={`${name} ${index + 1}`}
                item={item}
                removable={cases.length > min}
                onInput={(input) => changeList(list, (current) => {
                  return current.map((other) => other.key === item.key
                    ? { ...newCase(input), key: other.key }
                    : other);
                })}
                onRemove={() => changeList(list, (current) => {
                  return current.filter((other) => other.key !== item.key);
                })}
              />
            ))}
          </AnimatePresence>
        </ol>
        {cases.length < max && (
          <button
            type="button"
            className={styles.add}
            onClick={() => changeList(list, (current) => {
              return [...current, newCase()];
            })}
          >
            + Add {name.toLowerCase()}
          </button>
        )}
      </>
    );
  }

  return (
    <section className={step.step}>
      <header className={step.heading}>
        <h2 className={step.title}>Try to break it</h2>
        <p className={step.lead}>
          Type only the inputs: your solution writes the outputs. Examples
          are shown to players; hidden tests decide the score, so add edge
          cases, like the smallest and the biggest input.
        </p>
      </header>

      <div className={styles.section}>
        <h3 className={styles.subtitle}>
          Examples <span>players see these</span>
        </h3>
        {renderList('examples', 'Example')}
      </div>

      <div className={styles.section}>
        <h3 className={styles.subtitle}>
          Hidden tests <span>at least {LIMITS.tests.min}</span>
        </h3>
        {renderList('tests', 'Test')}
      </div>

      <div className={styles.run}>
        {running
          ? <Scribble label="Running your solution..." />
          : (
            <Button size="lg" onClick={() => void handleRun()}>
              Run my solution
            </Button>
          )}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>

      <Stamp text={stamp} color="var(--success)" onDone={hideStamp} />
    </section>
  );
}

/**
 * Tell whether two drafts run the same code on the same inputs.
 *
 * @param {ChallengeDraft} a One draft.
 * @param {ChallengeDraft} b The other.
 *
 * @returns {boolean} True when a run of one holds for the other.
 */
function sameRun(a: ChallengeDraft, b: ChallengeDraft): boolean {

  return a.language === b.language
    && a.code === b.code
    && a.examples.length === b.examples.length
    && allInputs(a).join('\0') === allInputs(b).join('\0');
}
