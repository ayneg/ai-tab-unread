# Status

1.0.0 was released on GitHub on 2026-12-25. 1.0.1 added a Japanese description for the Chrome Web Store; its
extension code is the same. 1.0.2 added the consent page the store policy asks for, 1.0.3 adds
Cursor Projects. 1.0.3 is built from `78618ad`; it is not on the Releases page and nothing is in the store yet.

## Verified
- Claude Code on the web and Cursor Web Agents: the main scenario passed on the live sites with the release build
  (`5daa535`), and so did two tabs at once and another window in front. See the results log in [docs/E2E-CHECKLIST.md](docs/E2E-CHECKLIST.md).
- Typecheck, lint, unit tests, and the built extension in real Chrome on artificial pages.

- 1.0.3 (`78618ad`): the maintainer reported on 2026-12-27 that the independent check and the live check passed. The
  results per scenario were not written down, so they are not counted as PASS in the log.

## Not verified yet
- 1.0.2 and 1.0.3 on the live sites, scenario by scenario. The markers for Claude and Cursor Web Agents are unchanged since `5daa535`; the
  start-up code is new in 1.0.2, Cursor Projects and the wait before its red dot in 1.0.3.
- Cursor Projects: markers were recorded only while a child agent worked (Japanese UI). Not recorded: the page after
  every agent has stopped, a run of the parent itself, a worker's page, the English UI, and how long a handover takes.
- Approval prompts, long multi-step runs, tabs hidden for over 5 minutes.
- Reload, SPA navigation and unrelated pages on the live sites (tested on artificial pages).
- Cursor in English; Claude chat.

## Design decisions
- **Consent before anything else.** The detection is started by the stored agreement and stopped by its withdrawal, in
  every open tab. An unreadable choice counts as no. See [store/LISTING.md](store/LISTING.md) for the policy basis.
- **Only the choice is stored.** A reload or a discarded tab is restored when the user opens it, which counts as viewing. Keeping
  state in memory avoids stored identifiers.
- **The background worker only opens the consent page** after installation. `document.visibilityState` and `document.hasFocus()` in the page are enough, so the
  `tabs` permission is not needed.
- **Unread wins over working.** Red stays until the tab is viewed or the conversation in it changes.
- **Guard against page loading.** A loading page can look busy. A run counts only if the page was idle for 2 s before
  it, or once it has lasted 10 s.
- **Site markers come from recordings.** Claude Code always shows a stop-like button, so `aria-busy` is used there.
  Cursor always has something `aria-busy`, so a short "Stop" label is used there. Each rests on one recorded run.
- **Cursor Projects: any agent counts.** With only a child working there is no stop button, but the agents pill above the
  message box shows running dots. The project's row in the sidebar said "finished" at that moment, so it is not used.
- **A Project has ended only after 5 s without work**, so that a handover between parent and children gives no red dot.
  The green dot goes away that much later too. Leaving the tab during the 5 s counts as having seen the end.

## Known limitations
- On a worker's page inside a Project without the agents pill, no end is recognized: no red dot.
- A run that is cancelled while the tab is not viewed gets a red dot, like any other end.
- "Needs approval" has no state of its own.
- Opening an existing session from a start page and leaving while it loads could give a false dot.
- A page whose security policy forbids `data:` images would hide the dot. Not the case on the two verified services.
- Claude chat matches English "Stop" labels only, and also accepts "Cancel" and "Interrupt".
