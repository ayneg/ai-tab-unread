# Status

1.0.0 was released on GitHub on 2026-12-25. 1.0.1 adds a Japanese description for the Chrome Web Store; the
extension code is the same. It is not in the store yet.

## Verified
- Claude Code on the web and Cursor Web Agents: the main scenario passed on the live sites with the release build
  (`5daa535`), and so did two tabs at once and another window in front. See the results log in [docs/E2E-CHECKLIST.md](docs/E2E-CHECKLIST.md).
- Typecheck, lint, unit tests, and the built extension in real Chrome on artificial pages.

## Not verified yet
- Approval prompts, long multi-step runs, tabs hidden for over 5 minutes.
- Reload, SPA navigation and unrelated pages on the live sites (tested on artificial pages).
- Cursor in English; Claude chat.

## Design decisions
- **No storage.** A reload or a discarded tab is restored when the user opens it, which counts as viewing. Keeping
  state in memory avoids a permission and any stored identifiers.
- **No background worker.** `document.visibilityState` and `document.hasFocus()` in the page are enough, so the
  `tabs` permission is not needed.
- **Unread wins over working.** Red stays until the tab is viewed or the conversation in it changes.
- **Guard against page loading.** A loading page can look busy. A run counts only if the page was idle for 2 s before
  it, or once it has lasted 10 s.
- **Site markers come from recordings.** Claude Code always shows a stop-like button, so `aria-busy` is used there.
  Cursor always has something `aria-busy`, so a short "Stop" label is used there. Each rests on one recorded run.

## Known limitations
- A run that is cancelled while the tab is not viewed gets a red dot, like any other end.
- "Needs approval" has no state of its own.
- Opening an existing session from a start page and leaving while it loads could give a false dot.
- A page whose security policy forbids `data:` images would hide the dot. Not the case on the two verified services.
- Claude chat matches English "Stop" labels only, and also accepts "Cancel" and "Interrupt".
