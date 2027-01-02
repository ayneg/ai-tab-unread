# Status

1.0.0 was released on GitHub on 2026-12-25, 1.3.0 on 2026-12-31, built from `325ce7c`, 1.4.0 on 2027-01-01, built from `8caf408`, 1.4.1 on 2027-01-02, built from `6d69d39`, and 1.4.3 on the same day, built from `bd9fc29`.
1.3.0 contains everything from the versions in between, which were not released:
- 1.0.1: Japanese description for the Chrome Web Store. 1.0.2: the consent page the store policy asks for. 1.0.3: Cursor Projects.
- 1.0.4: red dots are kept across reloads, restarts and updates. 1.1.0: optional desktop notifications. 1.2.0: ChatGPT, optional and experimental.
- 1.2.1: a larger dot, setup with one button and one question from Chrome, and "!" on the toolbar icon until the user has answered. 1.2.2: a withdrawal is cleaned up even if the page closes at once. 1.2.3 and 1.2.4: five faults in notifications, 1.2.5 and 1.2.6: races around consent and a clock set back; all found by independent checks.
- 1.3.0: number of unread conversations on the toolbar icon, a list of them that leads to their tabs, the conversation's name in notifications, and notifications per service.

1.4.0 adds a yellow dot while Claude Code on the web waits for the user.

1.4.1 shows the names of Claude Code sessions in the list and in notifications.

1.4.3 corrects the project pages of Claude Code: a yellow dot that was always there, and projects that were taken for one conversation.
It replaces 1.4.2, which was not released: there the list did not name a project that the sidebar has twice.

Nothing is in the Chrome Web Store yet.

## Verified
- Claude Code on the web and Cursor Web Agents: the main scenario passed on the live sites with the release build
  (`5daa535`), and so did two tabs at once and another window in front. See the results log in [docs/E2E-CHECKLIST.md](docs/E2E-CHECKLIST.md).
- Typecheck, lint, unit tests, and the built extension in real Chrome on artificial pages.

- 1.0.3 (`78618ad`): the maintainer reported on 2026-12-27 that the independent check and the live check passed. The
  results per scenario were not written down, so they are not counted as PASS in the log.

- 1.2.0 (`0d86396`) on the live chatgpt.com, Chrome 159 on macOS 27.2, Japanese UI: the maintainer reported on 2026-12-29 that the dots work,
  that green lasts through Thinking and a search, that the notification and the click on it work, and that a red dot came back after a restart of Chrome.
- 1.2.1 (`e44b71e`), Chrome 159 on macOS 27.2, Japanese UI: the maintainer reported on 2026-12-29 that all twelve live checks went as expected:
  setup with one question from Chrome, the dot's size, ChatGPT (background, watched, stopped, new chat, two tabs, moving between pages),
  Claude Code and Cursor, notifications, a restart of Chrome, turning ChatGPT off and withdrawing. One overall answer, not a log per scenario.
- 1.3.0 (`325ce7c`) on the live sites, on macOS: the maintainer reported that one background run each in Claude Code, Cursor and ChatGPT went as expected:
  the dots, the number on the toolbar icon, the conversation's name in the notification and in the list, and going to a tab from the list. One overall answer.
- The marker for yellow, in one live session of Claude Code on the web (2026-12-31, Chrome on macOS, Japanese UI), attributes only: it was there exactly while
  a question with choices (tab in front), a permission and a plan (tab hidden) waited, and gone after each answer. `aria-busy` stayed "true" throughout, so
  up to 1.3.0 the dot stays green while the user is needed.
- 1.4.0 (`8caf408`), one live session of Claude Code on the web (2027-01-01, Chrome on macOS), dots read from the page's icon by a script: a question with choices in a
  hidden tab gave yellow and no notification; yellow stayed when the tab was viewed and left, and came back after a reload; green after the answer; red at the end; red came back
  after a restart of Chrome and went when the tab was viewed. One notification at the end, and a click on it opened the tab; with Claude set to no notification, red only.
  Withdrawing the consent removed the dot.
- 1.3.0 in Chrome 159 with a window, on artificial pages: consent, the three services, number, list, notifications, a restart and a withdrawal, also with another window in front.

- Names in Claude Code on the web: an independent look at eight live sessions (2027-01-01) found the title to be always "Claude Code", so 1.3.0 and 1.4.0 show only the service
  there, whatever the overall answer about 1.3.0 above says. In all eight the heading's label and the first line of the sidebar's current row held the same name. Recorded in one
  more session (2027-01-02, English UI): both stay when the sidebar is closed or the tab hidden; going to the start page, the row changes first, then address and heading.

- 1.4.1 (`6d69d39`), one live session of Claude Code on the web (2027-01-02, Chrome on macOS, English UI), read by a script: the list showed the session's name, with the sidebar open
  and closed, and a click on it opened the tab. After the update from 1.4.0 nothing ran until the new consent was given.

- Project pages of Claude Code in two live projects (2027-01-02, Chrome on macOS, English UI), attributes and dots read by a script. With 1.4.1 a project in which nothing ran showed
  yellow without end: the page always holds an empty, unrendered place for a prompt. A run that ended in the background while another project was in front gave no red dot.
  Recorded for 1.4.2: `aria-busy` spans the project's own work as in a session; a question is a card of another kind (`data-open-decision`), the page is not busy while it is open,
  and the attribute goes with the answer; the title is "<name> - Claude Code"; opening a thread only adds `?thread=` to the address.
- 1.4.2 (`8d977f3`) in the same two projects on the same day, dots read by a script: none while nothing ran; a run in the background gave green, its question yellow, which stayed
  when the tab was viewed and left; green after the answer; red at the end, not cleared by viewing the other project, gone when viewed. The list showed "Claude" in place of the
  project's name: the sidebar has a pinned project twice, and in the row without a layout an icon's character follows the name. 1.4.3 leaves that row out.
- 1.4.3 (`bd9fc29`) on the same day, Chrome on macOS, English UI, read by a script. Projects: a red dot was still there after the update and a reload; a run in the background gave
  green, then red, not cleared by viewing the other project; the list showed the project's name, and a click on it opened the tab and cleared the dot; opening a thread and going back
  left no dot. Sessions: the list showed the right name after going from one session to another, after a reload and after a rename. Claude chat, one new conversation: green, red,
  its name in the list, gone when viewed.

## Not verified yet
- Names of sessions and projects on the live site: in a notification, and a session without a name yet.
- 1.4.3 in a project on the live site: a question. It was checked with 1.4.2, and that part is unchanged.
- Project pages of Claude Code: a permission and a plan there, and how long the work of the project itself may pause in between. Threads that work on their own are not shown (see below).
- The form of the page titles was not recorded, so the names are checked only for the conversations of that one live check. Notifications per service, a withdrawal
  and a restart of Chrome since 1.3.0 on the live pages of Cursor and ChatGPT.
- What 1.2.2 to 1.2.6 changed, by hand: what happens around a withdrawal and how notifications tell two runs apart.
- ChatGPT: errors, voice, canvas, the English UI. Any page state other than the two recorded ones gives no dot.
- Restoring red dots with many tabs, little memory or Memory Saver. With Chrome's own session restore (Chromium on Linux, 10 unread background
  tabs, artificial pages) all 10 were back within 12 s without opening a tab.
- `npm run e2e:local` cannot answer Chrome's permission prompt and uses a copy whose manifest grants the permissions from the start. The prompt
  itself was checked by hand.
- 1.0.2 and 1.0.3 on the live sites, scenario by scenario. The markers for Claude and Cursor Web Agents are unchanged since `5daa535`; the
  start-up code is new in 1.0.2, Cursor Projects and the wait before its red dot in 1.0.3.
- Cursor Projects: markers were recorded only while a child agent worked (Japanese UI). Not recorded: the page after
  every agent has stopped, a run of the parent itself, a worker's page, the English UI, and how long a handover takes.
- Yellow on the live site for a permission and for a plan (the marker was recorded there, the dot checked on artificial pages); the English UI; kinds of waiting other than the three recorded ones, which stay green.
- Long multi-step runs, tabs hidden for over 5 minutes.
- Reload, SPA navigation and unrelated pages on the live sites (tested on artificial pages).
- Cursor in English; Claude chat beyond that one conversation.

## Design decisions
- **Consent before anything else.** The detection is started by the stored agreement and stopped by its withdrawal, in
  every open tab. An unreadable choice counts as no. See [store/LISTING.md](store/LISTING.md) for the policy basis.
- **Stored: the choice, and one entry per unread conversation** (shortened SHA-256 of site and conversation id, and a time), since 1.0.4.
  Only red is stored; green is read from the page again. An entry goes when the conversation is viewed, after 30 days,
  or with the consent. If storage fails, dots work as before within the tab.
- **Restoring is not a completion.** `eventSeq` goes up only when this tab sees a run end. Anything that reacts to completions
  must use it, not the red dot.
- **Asked again after 1.0.3.** The older consent text said that nothing but the choice is stored, so that agreement does not cover 1.0.4.
- **No name is better than a wrong one.** A name comes from the page's title, without the site's own name. A title that has not changed since another conversation was open is not used.
  In a Claude Code session the heading counts (in a project the title), and only if no row of the sidebar contradicts it: one for another address, or with another name, means no name.
- **The list asks the open tabs.** Entries hold neither address nor name, and the `tabs` permission is not wanted. So an unread conversation without an open tab can only be counted.
- **Asked again for 1.3.0**, because the page's title was not covered before, and for 1.4.1, because the heading and the sidebar entry were not.
- **"Leave it to the service" and "no notification" do the same** in this extension; they differ in what the user means. Service notifications cannot be seen or changed from here.
- **Notifications: the optional permission is the switch.** The settings per service apply only while it is on. The tab reports a completion
  1 s after it, if its red dot is still there, so one that is seen at once is not announced. A conversation has one run
  at a time, so the worker drops a report of a run that started before the last reported one had ended: it is the same run, seen by another tab. If its end
  was seen over 90 s later, it counts as a new one. A report whose end is not later than the last one is always dropped. It keeps the times in `storage.session`, as Chrome may stop it at any time.
- **ChatGPT: the optional host permission is the switch**, so nobody is asked for more at an update. Chrome does not stop scripts in open
  tabs when a permission goes, so the worker mirrors it into `storage.local`, which those scripts watch together with the consent.
- **Dot of 20 of the icon's 32 pixels** (14 before 1.2.1). Compared at tab size on light and dark: larger ones hide which site it is.
- **One button.** ChatGPT and notifications are boxes on the consent page, not ticked in advance, and Chrome asks once for all of them. A refusal does not undo the consent.
- **ChatGPT: only the last turn's state counts**, and only the two recorded values. Anything else is unknown: no dot.
- **A click asks the tab first** whether the conversation is still open there. If not, or if the tab is gone or unloaded, nothing happens.
- **The background worker** opens the consent page, deletes outdated entries, runs the script on ChatGPT and shows notifications. `document.visibilityState` and `document.hasFocus()` in the page are enough, so the
  `tabs` permission is not needed.
- **Waiting is part of the run.** It is no completion and gives no notification. Yellow wins over red, because an answer is needed for anything to go on; the red mark is kept and
  comes back. Viewing the tab does not answer the prompt, so yellow stays. Waiting counts as proof of a run only after 2 s, as the last conversation's prompt may still be there after a switch.
- **A question in plain text is an end.** The agent has stopped and nothing marks it as a question: red, as before.
- **Unread wins over working.** Red stays until the tab is viewed or the conversation in it changes.
- **Guard against page loading.** A loading page can look busy. A run counts only if the page was idle for 2 s before
  it, or once it has lasted 10 s.
- **Site markers come from recordings.** Claude Code always shows a stop-like button, so `aria-busy` is used there.
  Cursor always has something `aria-busy`, so a short "Stop" label is used there. Each rests on one recorded run.
- **Claude Code projects: one key per project, and the project's own work counts.** A thread is opened beside the project's page, at the same address. While only a thread
  works, the page is not busy; the only sign of it that does not depend on the language is in the sidebar. There the two rows of one project disagreed, and one still said "running" after the
  end, so it is not used: no green for that, and no red when the thread ends. A thread's question gives yellow only while that thread is open in the tab.
- **Cursor Projects: any agent counts.** With only a child working there is no stop button, but the agents pill above the
  message box shows running dots. The project's row in the sidebar said "finished" at that moment, so it is not used.
- **A Project has ended only after 5 s without work**, so that a handover between parent and children gives no red dot.
  The green dot goes away that much later too. Leaving the tab during the 5 s counts as having seen the end.

## Known limitations
- A page title in a form that is not known is shown as it is, possibly with the site's name in it. Two conversations with the same name opened one after the other in a tab: the second is shown without a name.
- An open tab that Chrome has unloaded does not answer, so its conversation is counted as having no open tab.
- ChatGPT: in one of about 30 conversations an older turn was still marked as running. If that happens to the last turn, the green dot would stay.
- In a small window the boxes for ChatGPT and notifications can be below the fixed buttons; scroll to see them.
- Two tabs of one conversation: if a hidden tab misses the gap between two runs that end within 90 s and only that tab reports the second end, there is no
  notification for it. If one tab gets the page's updates seconds late, one end can be announced twice.
- If the system clock is set back, one end can be announced twice, or a run that ends soon after the last one not at all.
- A red dot stored between the listing and the deletion of a withdrawal's clean-up would be deleted too. In Chrome that gap was at most 1.3 ms in
  200 tries, and a new red dot needs a run seen for over 2 s after consent has been given again; Chrome carries out what is stored after the deletion in order.
- Runs of one conversation in one tab share a notification: a new one takes the place of the last.
- A notification stays in the system's list after the conversation has been viewed; only turning notifications off or withdrawing removes it.
- A conversation watched to its end in one tab can turn red if a second, hidden tab of it notices the end only after the user has left.
- A new chat has no id yet: if the tab is closed before the address gets one, its red dot is not kept.
- On a worker's page inside a Project without the agents pill, no end is recognized: no red dot.
- A run that is cancelled while the tab is not viewed gets a red dot, like any other end.
- Yellow exists for Claude Code on the web only. In the other services a prompt looks like whatever their markers say.
- Opening an existing session from a start page and leaving while it loads could give a false dot.
- A page whose security policy forbids `data:` images would hide the dot. Not the case on the two verified services and ChatGPT.
- Claude chat matches English "Stop" labels only, and also accepts "Cancel" and "Interrupt".
