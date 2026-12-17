/**
 * The challenge being written: state that survives a reload.
 */

// --- IMPORTS ---
import type { Language } from '../language/language.api.ts';
import { readPreferredLanguage } from '../language/language.api.ts';
import { clearDraft } from './creator.storage.ts';
import { readDraft } from './creator.storage.ts';
import { saveDraft } from './creator.storage.ts';
import type { ChallengeDraft } from './creator.types.ts';
import { newDraft } from './creator.utils.ts';
import { useEffect } from 'react';
import { useState } from 'react';

// --- CODE ---
/**
 * The draft and how to change it.
 */
export interface ChallengeDraftState {
  draft: ChallengeDraft;
  // whether it came back from an earlier visit
  restored: boolean;
  update: (change: (draft: ChallengeDraft) => ChallengeDraft) => void;
  // start a new challenge from scratch
  reset: () => void;
}

/**
 * Hold the draft, saving every change in the browser.
 *
 * @param {Language[] | null} languages The languages, null while loading.
 *
 * @returns {ChallengeDraftState} The draft and its setters.
 */
export function useChallengeDraft(
  languages: Language[] | null,
): ChallengeDraftState {

  const [restored] = useState(() => readDraft() !== null);
  const [draft, setDraft] = useState(() => readDraft() ?? newDraft('', ''));

  // no language yet: the player's usual one, with its starting code; set
  // while rendering, so the editor never shows an empty language
  if (languages && languages.length > 0 && draft.language === '') {
    const preferred = readPreferredLanguage();
    const language = languages.find((item) => item.id === preferred)
      ?? (languages[0] as Language);

    setDraft({ ...draft, language: language.id, code: language.template });
  }

  // every change is kept
  useEffect(() => saveDraft(draft), [draft]);

  return {
    draft,
    restored,
    update: setDraft,
    reset: () => {
      clearDraft();
      setDraft(newDraft('', ''));
    },
  };
}
