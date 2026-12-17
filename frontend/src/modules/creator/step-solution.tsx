/**
 * Step three: the code that solves it, which writes the outputs.
 */

// --- IMPORTS ---
import { Select } from '../../components/select/select.tsx';
import { CodeEditor } from '../game/code-editor.tsx';
import type { Language } from '../language/language.api.ts';
import type { StepProps } from './creator.types.ts';
import { clearOutputs } from './creator.utils.ts';
import styles from './step-solution.module.css';
import step from './step.module.css';

// --- CODE ---
/**
 * Props of the solution step.
 */
export interface StepSolutionProps extends StepProps {
  languages: Language[];
}

/**
 * Render the third step.
 *
 * @param {StepSolutionProps} props The draft, its setter and the languages.
 *
 * @returns {JSX.Element} The step.
 */
export function StepSolution({ draft, update, languages }: StepSolutionProps) {

  /**
   * Switch language, swapping the starting code when nothing was written.
   *
   * @param {string} id The language picked.
   *
   * @returns {void}
   */
  function pickLanguage(id: string): void {

    const next = languages.find((language) => language.id === id);

    update((current) => {
      const previous = languages.find((language) => {
        return language.id === current.language;
      });

      const untouched = current.code.trim() === ''
        || current.code === previous?.template;

      return {
        ...current,
        language: id,
        code: untouched && next ? next.template : current.code,
        examples: clearOutputs(current.examples),
        tests: clearOutputs(current.tests),
      };
    });
  }

  return (
    <section className={step.step}>
      <header className={step.heading}>
        <h2 className={step.title}>Solve it yourself</h2>
        <p className={step.lead}>
          Your solution writes the expected outputs, so players are judged
          against a program that works. It reads stdin and prints the
          answer, like theirs will.
        </p>
      </header>

      <div className={styles.toolbar}>
        <span className={step.label}>Written in</span>
        <Select
          label="Language"
          value={draft.language}
          options={languages.map((language) => ({
            value: language.id,
            label: language.name,
          }))}
          onChange={pickLanguage}
        />
      </div>

      <CodeEditor
        language={draft.language}
        value={draft.code}
        onChange={(code) => update((current) => ({
          ...current,
          code,
          examples: clearOutputs(current.examples),
          tests: clearOutputs(current.tests),
        }))}
      />

      <p className={styles.note}>
        It goes into the pull request too, so reviewers can check it.
      </p>
    </section>
  );
}
