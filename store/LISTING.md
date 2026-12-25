# Chrome Web Store: listing draft

Nothing here has been submitted. Checked against these official pages on
2026-12-24; the form itself is visible only with a developer account, so
compare again before submitting:
[privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy),
[program policies](https://developer.chrome.com/docs/webstore/program-policies/policies),
[listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

## Listing

| Field | Value |
| --- | --- |
| Name | AI Tab Unread |
| Category | Productivity (to confirm in the form) |
| Languages | English, Japanese |
| Price | Free |
| Store icon | `public/icons/icon-128.png` |
| Screenshots, 1280×800 | `store/screenshot-en.png`, `store/screenshot-ja.png` |
| Small promo tile, 440×280 | `store/promo-440x280.png` |
| Privacy policy URL | https://github.com/ayneg/ai-tab-unread/blob/main/PRIVACY.md |
| Support URL | https://github.com/ayneg/ai-tab-unread/issues |

The short description comes from `public/_locales/`, which also makes the
Japanese listing available. The screenshots show
the real extension in real Chrome on demo pages with made-up titles.

### Description (English)

> See which AI tab needs you.
>
> When several AI agents work in different tabs, it is hard to tell which one
> has finished. AI Tab Unread puts a small dot on the tab icon:
>
> • Green: the AI is working
> • Red: it finished while you were not looking
> • No dot: idle, or already viewed
>
> The red dot stays until you view the tab. Then the original icon comes back.
>
> Works with Claude Code on the web and Cursor Web Agents. Claude chat is
> experimental.
>
> Private by design: no account, and nothing is sent or stored. To tell whether
> the AI is working, the extension checks page markers such as a "Stop" button,
> in the tab's memory only. It does not read your conversations.
>
> If a site changes its page, the dots may stop working until an update.
>
> Unofficial. Not affiliated with, endorsed by or sponsored by Anthropic or
> Anysphere.

### 説明（日本語）

> 終わった AI のタブが、ひと目でわかります。
>
> いくつものタブで AI に作業を任せていると、どれが終わったのかわかりにくくなります。
> AI Tab Unread は、タブのアイコンに小さな点を付けます。
>
> ・緑：AI が作業中
> ・赤：見ていない間に完了
> ・点なし：待機中、または確認済み
>
> 赤い点はタブを見るまで残り、見ると元のアイコンに戻ります。
>
> Claude Code（Web 版）と Cursor Web Agents で使えます。Claude チャットは試験的な対応です。
>
> 登録は不要で、データの送信と保存はしません。AI が作業中かどうかを判定するため、「停止」ボタンなどの
> 画面上の目印を、タブのメモリ上でだけ調べます。会話の内容は読み取りません。
>
> サイトの画面が変わると、更新するまで点が出なくなることがあります。
>
> 非公式のツールです。Anthropic、Anysphere とは関係ありません。

## Privacy fields

**Single purpose**
> Show on the tab icon whether an AI assistant in that tab is working or has
> finished while the user was not looking.

**Host access justification** (content script on `claude.ai`, `cursor.com/agents`, `www.cursor.com/agents`)
> The extension must run on these pages to detect whether a run is in progress,
> from interface markers such as a "Stop" button or the aria-busy attribute, and
> to draw the dot on that page's tab icon. It does not run on any other page and
> requests no other permission.

**Remote code:** No. All code is in the package.

**Data usage.** The [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
requires disclosure even when data is processed only on the device. Read each
definition in the form, then:

| Category | Answer | Reason |
| --- | --- | --- |
| Website content | Yes | button labels and page attributes are examined in memory |
| Web history | No, unless the form's definition covers the current address | the address of the open page is used in memory; no list of visited pages is made |
| All others | No | not examined |

Certify the three statements (no sale, no unrelated use, no credit use): all
are true, because nothing leaves the tab.

**Open point.** The policy also asks for disclosure and consent inside the
product when user data is handled. The extension has no interface for that; it
relies on this disclosure and on Chrome's own install prompt, which names the
sites. If the review objects, a consent page has to be added.

## Notes for the reviewer

> The extension has no interface of its own. To test it with a Claude account:
> 1. Open https://claude.ai/code and start a task that runs for about a minute.
>    A green dot appears on the tab icon.
> 2. Switch to another tab until the task ends. The dot turns red.
> 3. Return to the tab. The dot disappears and the original icon is back.

## Policy check, 2026-12-24

| Requirement | State |
| --- | --- |
| Narrow single purpose, clearly described | Met: one function |
| Narrowest permissions | Met: no permissions, three match patterns |
| No remotely hosted code | Met: checked by `npm run package` |
| Privacy fields, policy and behavior agree | Met: texts agree, policy is public |
| Limited Use statement on a public page | Met: in `PRIVACY.md` |
| Disclosure of data handled on the device | Drafted above; one open point |
| Accurate listing, no misleading claims or keyword spam | Unchecked services are labelled |
| No infringement or impersonation | Own icon; other names used only to say where it works |
| Icon 128 px PNG with 96 px artwork; screenshot 1280×800 | Met |

## Needs the owner before submission
- Developer account: registration, fee, two-step verification, verified contact
  address, publisher name, trader or non-trader declaration.
- Approval to submit.
