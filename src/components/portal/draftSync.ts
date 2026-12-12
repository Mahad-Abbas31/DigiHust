/**
 * Synchronizes a local CMS form draft when upstream cloud content updates.
 * Preserves unsaved local edits if the draft diverges from its previous cloud source.
 */
export function syncDraft<T>(currentDraft: T, previousSource: T, nextSource: T): T {
  if (Object.is(currentDraft, previousSource)) {
    return nextSource;
  }

  try {
    return JSON.stringify(currentDraft) === JSON.stringify(previousSource)
      ? nextSource
      : currentDraft;
  } catch {
    return currentDraft;
  }
}
