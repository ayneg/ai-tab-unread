# E2E checklist (live sites) / 実機 E2E チェックリスト

Record for every run: date (JST), Chrome version, extension commit, service,
page type, result, notes. Do **not** paste conversation content, account
names, URLs containing ids, or screenshots with private data into the repo.

**A live scenario is PASS only with (1) what was seen in the real tab strip, and
(2) the build SHA reported by the tab itself (`status` below).** A build on
disk is not evidence of what Chrome had loaded.
The release build has no `status`: use the version shown on the extension's details
page in `chrome://extensions`, which contains the SHA.

Setup: `npm run build:dev` → `chrome://extensions` → Developer mode → Load
unpacked → `dist-dev/`. Have only one copy of the extension enabled: two would
fight over the icon. After every rebuild, reload the extension **and** the tab.

Dev console (page console of the AI tab):
```js
aiTab = (c) => { new Image().src = 'data:,'; document.dispatchEvent(new CustomEvent('ai-tab-unread-dev', { detail: c })) }
aiTab('status')   // build SHA, detected state, icon type/sizes, CSP block count
aiTab('unread')   // force red      aiTab('working')  // force green   aiTab('waiting')  // force yellow
aiTab('clear')    // original icon  aiTab('auto')     // back to the detected state
```

## Before the live run
- [ ] `npm ci --ignore-scripts && npm run check && npm run e2e:local` all pass
      (set `CHROME_PATH` if Chrome is not found). This proves the plumbing in
      real Chrome with artificial pages, not the live selectors.
- [ ] Owner has approved using their logged-in Chrome and sending prompts.
      Budget: about 6 short prompts per service, on existing plans only. Ask for
      a long plain answer (e.g. "count from 1 to 300 in words") so a run lasts
      longer than the tab switch.

Order: Claude Code Web first (the main use case), then Claude chat, then Cursor;
one service fully (§0 → §1) before the next. Stop and fix the selectors
if §0 shows no marker that appears during a run **and** disappears after it.

## 0. Selector discovery (per service, before any claim)
Paste `scripts/discover-selectors.js` into the AI tab's DevTools console, then
send a prompt. It prints a line whenever a candidate marker changes, without
page text, ids or full labels. `copy(aiTabUnreadReport())` copies the record;
`aiTabUnreadStop()` ends it.
- [ ] Idle page: `stopButtons` is empty. (A permanent "Cancel…"/"Stop…" button
      would read as WORKING forever and suppress every mark.)
- [ ] During one multi-step run the WORKING marker never drops out between
      steps for longer than ~0.3 s (it would produce an early mark).
- [ ] While a response is running, which element/attribute proves WORKING?
      (e.g. enabled `button[aria-label="Stop response"]`, `data-is-streaming`)
- [ ] Rendering alone: `aiTab('unread')`, `'working'`, `'waiting'`, `'clear'` show red, green, yellow and the
      original icon in the tab strip. `blockedDataImages` above 0 means the page's CSP
      forbids the dot: the href changes but nothing is drawn.
- [ ] Claude Code Web: open a session directly in a background tab → no dot once
      it has loaded (`aria-busy` might also be used for page loading).
- [ ] When finished, which element proves IDLE? Does WORKING evidence vanish
      reliably, also for tool-use / multi-step agent runs?
- [ ] Is there an "awaiting approval / needs input" state? (P0: treat as UNKNOWN
      unless decided otherwise)
- [ ] URL pattern of a conversation / session; does it change mid-run?
- [ ] Any iframes or shadow DOM around these elements?
- [ ] Update `src/adapters/sites.ts` and fixtures; mark the selector verified
      with date.

## Consent (1.0.2 and later)
- [ ] Installation opens the consent page in Chrome's language; both choices are offered.
- [ ] Before agreeing, and after declining: a run shows no dot.
- [ ] Agree → green, red, gone, in a tab opened or reloaded after installation.
- [ ] Withdraw from the toolbar icon with a dot showing → original icon at once, and no dot for the next run.
- [ ] Restart Chrome → the choice is kept and the page does not open again.

## 1. Core scenarios (each of: Claude chat, Claude Code Web, Cursor Web Agents)
- [ ] While a run is in progress, viewed or not → green dot; no green when idle.
- [ ] Unread tab with a follow-up run → stays red until viewed, then green.
- [ ] Approval prompt / needs input during a run → Claude Code Web: see 1e. Others: record the color shown.
- [ ] Start a run → switch to another tab in the same window → run finishes →
      red dot appears (note delay).
- [ ] Return to the tab → dot clears, original favicon restored.
- [ ] Start a run and stay on the tab → no dot.
- [ ] Start a run → focus a **different Chrome window** while the tab stays
      visible → finishes → dot appears; it stays until that window is focused.
- [ ] Cancel/stop a run while away → document result (expected: dot, since
      WORKING→IDLE was observed; decide if that is desired).
- [ ] Two tabs of the same service running concurrently → only the finished,
      unviewed tab is marked.

## 1b. Cursor Projects (1.0.3 and later)
- [ ] Give the parent a task that starts at least two child agents. Parent stopped, a child running → green.
- [ ] One child finishes while another runs → stays green, no red.
- [ ] Control passes between parent and children → no red in between. If there is one, record how long nothing was running.
- [ ] Everyone stopped while another tab is in front → red (about 5 s later than elsewhere). Back to the tab → gone.
- [ ] Everyone stopped while the tab is viewed → green goes away, no red.
- [ ] Open a worker inside the Project and go back → the color follows the whole Project.
- [ ] The same with Cursor in English.
- [ ] An ordinary agent under `/agents` behaves as before.

## 1e. Waiting for the user (1.4.0 and later, Claude Code Web)
- [ ] A permission, a question with choices, a plan: each in the background → yellow, no notification.
- [ ] Open the tab without answering, leave again → still yellow.
- [ ] Answer, leave → green, then red at the end, one notification, gone when viewed.
- [ ] Red dot, then a follow-up run that waits → yellow. Answered from another device, tab not viewed → red again; viewed → green.
- [ ] Reload the tab while it waits → yellow again.
- [ ] A dialog or menu of the site opened while idle → no yellow.
- [ ] Deny, or stop the run at the prompt → no yellow left.

## 1f. Claude Code projects (1.4.2 and later)
- [ ] A project in which nothing runs → no dot, also after a reload.
- [ ] A run of the project ends in the background while another project is viewed → red; viewing that other project does not clear it, viewing this one does.
- [ ] The project asks a question with choices in the background → yellow; answered → green, then red at the end if not viewed.
- [ ] Open a thread and go back → no dot appears or goes because of it.
- [ ] The list and the notification show the project's name.
- [ ] Only a thread works → no dot (a known limit).

## 1c. Red dots that survive (1.0.4 and later)
- [ ] Update from 1.0.3 → the consent page opens and asks again; no dots until agreed.
- [ ] Red dot in a background tab, reload that tab from its context menu → red again.
- [ ] Red dots in several tabs, quit Chrome completely, start it with the tabs restored → write down which tabs are red
      at once, which only after they load, and which were loaded at all.
- [ ] View one of them → gone. Quit and start again → it stays clear, the others are red.
- [ ] A run in progress while Chrome quits → after the start green only if it still runs; no red for an end nobody saw.
- [ ] The same conversation in two tabs or windows → viewing one clears both. Another conversation stays red.
- [ ] Reload the extension, then the tabs → red dots are back.
- [ ] Withdraw consent with red dots showing, agree again, reload → the old dots do not come back.
- [ ] A new chat finishes in the background, then reload → still red.

## 1d. Notifications (1.1.0 and later)
- [ ] After agreeing, notifications are off; a background completion gives a red dot and no notification.
- [ ] Turn on → Chrome asks. Deny → still off, dots work. Turn on again and allow → on.
- [ ] Background completion → one notification with the service name and the fixed sentence only (note the delay).
- [ ] Completion while watching; reload or restart with a red dot → no notification.
- [ ] Next completion while still red → another one. Two conversations → one each. One conversation in two tabs → one.
- [ ] Click → Chrome comes to the front with that tab, dot gone. Close the tab first, then click → nothing.
- [ ] Dismiss a notification → the dot stays red.
- [ ] Notifications for Chrome off in the system's settings → dots work.
- [ ] Turn off, or withdraw consent → shown ones disappear, none any more. Agree again → notifications are off.

## 1e. ChatGPT (1.2.0 and later)
- [ ] After the update or agreeing, ChatGPT is off: a run there shows no dot, and Claude and Cursor work as before.
- [ ] Turn on → Chrome asks for chatgpt.com. Deny → still off. Turn on again and allow → on. Reload the ChatGPT tab.
- [ ] Short answer, long answer, Thinking, a run with tools (search, image): green from start to end without a gap, red in the background, gone when viewed.
- [ ] Watched to the end → no red. Stop button pressed → green goes away. Error or lost connection → record what is shown.
- [ ] New chat from the start page finishes in the background → red; reload → still red.
- [ ] Switch to another conversation, a GPT, a project, settings and back → no dot that belongs elsewhere.
- [ ] The same in English.
- [ ] With notifications on: one that says "ChatGPT"; click → that tab.
- [ ] Turn off with a dot showing → original icon at once, no dot for the next run. Restart Chrome → still off. Turn on, restart → still on.

## 1f. Setup and dot size (1.2.1 and later)
- [ ] New installation → the page opens, "!" on the toolbar icon (pin it to see it), both buttons in view without scrolling.
- [ ] Tick both boxes, agree → Chrome asks once, for chatgpt.com and notifications. Allow → everything on, "!" gone.
- [ ] The same with "Deny" → agreed, both off, Claude and Cursor work.
- [ ] Agree without a tick → no question. Close the page without an answer, restart Chrome → "!" is still there.
- [ ] Update from 1.2.0 → not asked again, settings kept.
- [ ] The larger dot is easy to see at the usual tab width, light and dark; the site's icon can still be recognized.

## 1g. Unread number, list, names (1.3.0 and later)
- [ ] Update from an older version → asked to agree again, "!" until then. The dots start again after agreeing.
- [ ] Two background completions → "2" on the toolbar icon; view one → "1"; view the other → no number.
- [ ] Click the icon → both listed, newest first. For Claude Code, Cursor and ChatGPT: is the name the one shown in the service? Record the form of the page's title.
- [ ] Click an entry → that tab, also in another window; the list closes, the number goes down.
- [ ] Close an unread tab → counted apart. "Mark these as read" → number goes down, listed ones stay.
- [ ] Notification → name as title, service and fixed sentence below. Rename the conversation → new name next time.
- [ ] Switch to another conversation in the same tab, let it finish in the background → never the old name.
- [ ] Claude Code: the session's name in the list and the notification, with the sidebar open and closed; switch sessions, rename one (1.4.1 and later).
- [ ] Turn names off → service only. Set one service to "Leave it to the service's own" or "No notification" → none for it, the others as before, dots stay. Restart Chrome → settings kept.

## 2. Robustness
- [ ] Open a tab while a run is already in progress → no mark at finish unless
      WORKING was observed by the extension (it is observed in this case:
      confirm acceptable).
- [ ] New chat (`/new` → `/chat/<id>`) completes in background → marked.
- [ ] Switch conversation inside the SPA → no carry-over of marks.
- [ ] Site re-renders / changes its favicon (e.g. theme switch) while marked →
      still marked; correct icon restored afterwards.
- [ ] Background tab for >5 min (intensive throttling) → mark still appears
      (record delay).
- [ ] Memory Saver discards the tab → document behaviour.
- [ ] Non-target sites unaffected; DevTools Performance: no sustained CPU.

## Results log

Commits are from the development history before the first public release. "Owner" is the maintainer.

| Date (JST) | Chrome | Commit | Service | Scenario | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-22 | 159.0.8154.113 headless | (see STATUS) | Local PoC | background completion → badge (simulated unfocused) | PASS | badge PNG = original icon + red dot |
| 2026-12-22 | 159.0.8154.113 headless | (see STATUS) | Local PoC | completion while focused → no badge | PASS | |
| 2026-12-23 | 159.0.8154.112 headless | (see STATUS) | Artificial page at all 3 service URLs | `npm run e2e:local`, real tab switch | PASS | dot 3.7–4.1 s after switching, 2.5 s run |
| 2026-12-23 | 159.0.8154.112 headful (Xvfb) | (see STATUS) | Artificial page at claude.ai/chat | as above + other window focused | PASS | dot seen in the real tab strip |
| 2026-12-23 | 159.0.8154.113 headless (Mac) | a189f4b | Artificial page at all 3 service URLs | `npm run e2e:local` | PASS | other-window case skipped (headless) |
| 2026-12-24 | 159.0.8154.113 (MacBook) | 4bf64fa (old build, before the fixes) | Claude chat, live | general use | REPORTED WORKING, not counted | per-scenario results and §0 marker output not received; repeat on the fixed build |
| 2026-12-24 | 159 (MacBook) | a65c6f0 | Claude Code Web, live | completion in background | **FAIL** | no dot. Recorded run (summary from owner): stop-like button enabled before/during/after; `aria-busy` true for the whole run; `data-is-streaming` intermittent |
| 2026-12-24 | 159 (MacBook) | 889d92a | Claude Code Web, live | completion in background | PARTIAL | detection, badge PNG and favicon swap confirmed (owner's report); dot in the tab strip not yet seen by eye |
| 2026-12-24 | 159.0.8154.112 headful (Xvfb) | 889d92a | Artificial Claude Code page | tab-strip screenshots, 4 icon setups | see notes | dot visible: plain link, `type="image/svg+xml"` with a PNG badge, SVG + PNG links. **Not** visible: page CSP `img-src 'self'` (no `data:`) although the href was swapped |
| 2026-12-24 | 159 (MacBook) | not recorded (`889d92a` was on disk) | Claude Code Web, live | completion in background → dot in the tab strip | REPORTED, not counted | owner first reported no dot, later that the red dot was seen; the loaded build was not recorded. Repeat with `aiTab('status')` |
| 2026-12-24 | 159.0.8154.112 headless | 7144c63 | Artificial pages, release and dev builds | `e2e:local`, `e2e:dev`: working, unread, precedence, SPA, reload, loading in background, restore, requests | PASS | release build leaves cursor.com alone |
| 2026-12-24 | 159.0.8154.112 headful (Xvfb) | 7144c63 | Artificial Claude Code page | same + other window focused; forced rendering with tab-strip screenshots | PASS | red and green seen with plain, SVG-typed, SVG + PNG and no icon link; nothing drawn when the CSP forbids `data:` |
| 2026-12-24 | 159 (MacBook) | `1bc2358` dev on disk; SHA from the tab not received | live, service not stated | working → green dot | REPORTED, not counted | seen by the owner. No build before `7144c63` can draw green, so a candidate build was loaded; `aiTab('status')` output still needed for the exact SHA |
| 2026-12-24 | 159 (MacBook) | `1bc2358` dev on disk; SHA from the tab not received | live, service not stated | background completion: green → red; back to the tab → dot gone | REPORTED, not counted | seen by the owner; only the `aiTab('status')` line and the service name are missing to count it |
| 2026-12-24 | 159 (MacBook) | `1bc235842c2013c833bd5ec4904cf2828e4481c4` dev, reported by the tab | Claude Code Web, live | working → green; background completion → red; back to the tab → dot gone | **PASS** | dots seen by the owner in the tab strip. `status` (adapter `claude-code-web`, IDLE) was taken afterwards on a freshly loaded tab, so its completion count is 0; it is the only installed build that draws green. `blockedDataImages` 0: the CSP allows the badge. The page has two icon links (SVG, and one without type) |
| 2026-12-24 | 159 (MacBook) | `1bc235842c2013c833bd5ec4904cf2828e4481c4` dev, reported by the tab | Cursor Web Agents, live | §0 recording of one run | RECORDED | stop button (「停止」, 5 characters) from +79.0 s to +122.6 s without a gap, absent before and after; `aria-busy` 1 throughout; 4 icon links; path `/agents/<id>`. This build cannot detect it |
| 2026-12-24 | 159 (MacBook) | `d89d3f0` dev on disk; SHA from the tab not received | Cursor Web Agents, live | indicator during and after a run | REPORTED WORKING, not counted | owner: "worked"; the colors seen and the `aiTab('status')` line are still needed. Earlier builds could not detect Cursor runs in the Japanese UI |
| 2026-12-24 | 159 (MacBook) | `d89d3f0` dev on disk; SHA from the tab not received | Cursor Web Agents, live | working → green; background completion → red; back to the tab → dot gone | REPORTED, not counted | seen by the owner; only the `aiTab('status')` line is missing |
| 2026-12-24 | 159 (MacBook) | `d89d3f07eb798ab5065ba55db36cc1eb8b3a9357` dev, reported by the tab | Cursor Web Agents, live (Japanese UI) | working → green; background completion → red; back to the tab → dot gone | **PASS** | dots seen by the owner in the tab strip; `status` from the same tab: adapter `cursor-web-agents`, 2 completions, `blockedDataImages` 0, original icons back (SVG, any-size, 192 and 512 PNG) |
| 2026-12-24 | MacBook, version not stated | `5daa535` release on disk; version from the details page not received | Claude Code Web and Cursor Web Agents, live | 1. Claude Code: green, red, gone. 2. Cursor: same. 3. two tabs at once: only the finished one red. 4. other window focused: red on completion | REPORTED, not counted | owner: all four as expected. Only the version line is missing |
| 2026-12-24 | MacBook, version not stated | `5daa535cd3c9` release, shown by `chrome://extensions` (owner's screenshot, enabled) | Claude Code Web, live | release build: working → green; background completion → red; back to the tab → dot gone | **PASS** | seen by the owner. The build on disk was compared with the packaged ZIP: identical |
| 2026-12-24 | as above | as above | Cursor Web Agents, live | same | **PASS** | as above |
| 2026-12-24 | as above | as above | live, service not stated | two tabs at once → only the finished one is red | **PASS** | as above |
| 2026-12-24 | as above | as above | live, service not stated | tab visible, another Chrome window focused → red on completion | **PASS** | as above |
| 2026-12-26 | MacBook, version not recorded | detection code of 1.0.3, run by hand in the page; the extension was not loaded | Cursor Projects, live (Japanese UI) | one look at a Project whose child agent was working | RECORDED | agents pill with running dots, no stop button, the Project's sidebar row said "finished". The code answered WORKING. 1.0.2 does not run on `/projects`. No dot, no end of a run seen |
| 2026-12-27 | MacBook, version not stated | `78618ad` release (1.0.3) on disk, identical to the packaged ZIP; version from the details page not received | live, services not stated | independent check and live check of 1.0.3 | REPORTED, not counted | owner: both passed. The results per scenario and the version line are missing |
