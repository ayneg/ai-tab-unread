/**
 * "Is the user actually looking at this tab?"
 *
 * Observed = document is visible AND the document has focus. `hasFocus()` is
 * false when another Chrome window (or another app) is in front, which
 * prevents marking a tab as read just because it is the active tab of a
 * background window. Needs no extension permissions.
 */

export function isObserved(doc: Document): boolean {
  return doc.visibilityState === 'visible' && doc.hasFocus();
}

/** Calls `onChange` with the current observed value whenever it may change. */
export function watchVisibility(
  win: Window,
  onChange: (observed: boolean) => void,
): () => void {
  const doc = win.document;
  let last: boolean | undefined;
  const check = (): void => {
    const now = isObserved(doc);
    if (now !== last) {
      last = now;
      onChange(now);
    }
  };
  const events = ['focus', 'blur', 'pageshow', 'pagehide'] as const;
  doc.addEventListener('visibilitychange', check);
  for (const e of events) win.addEventListener(e, check);
  check();
  return () => {
    doc.removeEventListener('visibilitychange', check);
    for (const e of events) win.removeEventListener(e, check);
  };
}
