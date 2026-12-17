/**
 * Step five: who wrote it, a last look, and off to GitHub.
 */

// --- IMPORTS ---
import { Button } from '../../components/button/button.tsx';
import { Paper } from '../../components/paper/paper.tsx';
import { TextField } from '../../components/text-field/text-field.tsx';
import { Mark } from '../game/mark.tsx';
import { Problem } from '../game/problem.tsx';
import type { StepProps } from './creator.types.ts';
import { pullRequestLink } from './creator.utils.ts';
import { toChallengeFile } from './creator.utils.ts';
import { toFileName } from './creator.utils.ts';
import { toPreviewChallenge } from './creator.utils.ts';
import styles from './step-send.module.css';
import step from './step.module.css';
import { AnimatePresence } from 'motion/react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { useState } from 'react';
import { Link } from 'react-router';

// --- GLOBALS ---
// how long the copy button shows how the copy went
const FLASH_MS = 1800;

// --- CODE ---
/**
 * How a click on the copy button went; the id tells clicks apart.
 */
interface Flash {
  ok: boolean;
  id: number;
}

/**
 * Props of the send step.
 */
export interface StepSendProps extends StepProps {
  // the name of the language the solution is in
  languageName: string;
  // checks every step, true when it can go
  onSend: () => boolean;
}

/**
 * Render the last step.
 *
 * @param {StepSendProps} props The draft, its setter and the send check.
 *
 * @returns {JSX.Element} The step.
 */
export function StepSend({
  draft,
  update,
  languageName,
  onSend,
}: StepSendProps) {

  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);
  // how the last click on the copy button went, shown for a moment
  const [flash, setFlash] = useState<Flash | null>(null);

  // the button goes back to normal after a moment
  useEffect(() => {

    if (!flash) {
      return;
    }

    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);

    return () => window.clearTimeout(timer);
  }, [flash]);

  const content = toChallengeFile(draft);
  const link = pullRequestLink(toFileName(draft), content);

  /**
   * Put the file on the clipboard.
   *
   * @returns {Promise<boolean>} False when the browser refused.
   */
  async function copyFile(): Promise<boolean> {

    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      return true;

    // blocked: the file is still shown below, to copy by hand
    } catch {
      setCopied(false);
      return false;
    }
  }

  /**
   * Open GitHub's editor with the file, keeping a copy at hand.
   *
   * @returns {void}
   */
  function handleOpen(): void {

    if (!onSend()) {
      return;
    }

    void copyFile();
    window.open(link.url, '_blank', 'noopener');
    setOpened(true);
  }

  const checklist = [
    `${draft.difficulty === 'easy' ? 'An' : 'A'} ${draft.difficulty} `
      + `challenge, ${draft.minutes} minutes a round`,
    `Solved in ${languageName}`,
    `${count(draft.examples.length, 'example')} and `
      + `${count(draft.tests.length, 'hidden test')}`,
  ];

  return (
    <section className={step.step}>
      <header className={step.heading}>
        <h2 className={step.title}>Send it to the arena</h2>
        <p className={step.lead}>
          It goes to GitHub as a pull request. The community reviews it, and
          once it is merged it joins the draw, with your name on it. It is
          public there, solution included, see{' '}
          <Link to="/privacy">privacy</Link>.
        </p>
      </header>

      <div className={step.columns}>
        <div className={styles.side}>
          <TextField
            label="Your GitHub username"
            placeholder="octocat"
            autoComplete="username"
            maxLength={39}
            value={draft.author}
            onChange={(event) => {
              const author = event.target.value.replace(/^@/, '');
              update((current) => ({ ...current, author }));
            }}
          />

          <ul className={styles.checklist}>
            {checklist.map((item) => (
              <li key={item}>
                <Mark passed />
                {item}
              </li>
            ))}
          </ul>

          <Button size="lg" block onClick={handleOpen}>
            Open the pull request
          </Button>

          <AnimatePresence>
            {opened && (
              <motion.div
                initial={{ opacity: 0, y: 16, rotate: -1 }}
                animate={{ opacity: 1, y: 0, rotate: 0.5 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                <Paper fill="var(--crown)" shadow={4}>
                  <h3 className={styles.nextTitle}>On GitHub, now:</h3>
                  <ol className={styles.next}>
                    {!link.prefilled && (
                      <li>
                        Paste the file: it was too big for the link
                        {copied ? ', and it is on your clipboard' : ''}.
                      </li>
                    )}
                    <li>Click <strong>Commit changes...</strong></li>
                    <li>Then <strong>Propose changes</strong></li>
                    <li>And <strong>Create pull request</strong></li>
                  </ol>
                  <p className={styles.thanks}>
                    Thanks for making the game bigger!
                  </p>
                </Paper>
              </motion.div>
            )}
          </AnimatePresence>

          <details className={styles.file}>
            <summary>See the file</summary>
            <motion.pre
              key={flash?.id}
              initial={flash?.ok ? { backgroundColor: '#ffe9a8' } : false}
              animate={{ backgroundColor: '#fffdf6' }}
              transition={{ duration: 0.9 }}
            >
              {content}
            </motion.pre>
            <Button
              variant="secondary"
              onClick={() => void copyFile().then((ok) => {
                setFlash({ ok, id: Date.now() });
              })}
            >
              <motion.span
                key={flash ? String(flash.ok) : 'idle'}
                className={styles.copy}
                data-flash={flash ? String(flash.ok) : undefined}
                initial={flash ? { scale: 0.6 } : false}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 700, damping: 14 }}
              >
                {flash && <Mark passed={flash.ok} />}
                {copyLabel(flash)}
              </motion.span>
            </Button>
          </details>
        </div>

        <div className={styles.preview}>
          <Problem challenge={toPreviewChallenge(draft)} />
        </div>
      </div>
    </section>
  );
}

/**
 * The copy button's label, by how the last copy went.
 *
 * @param {Flash | null} flash The last copy, while it is shown.
 *
 * @returns {string} The label.
 */
function copyLabel(flash: Flash | null): string {

  if (!flash) {
    return 'Copy the file';
  }

  return flash.ok ? 'Copied!' : 'Blocked: select it by hand';
}

/**
 * Say how many of something there are.
 *
 * @param {number} amount How many.
 * @param {string} noun What, in the singular.
 *
 * @returns {string} E.g. "1 example" or "3 examples".
 */
function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
