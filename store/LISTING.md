# Chrome Web Store: listing draft

For 1.4.2 (a draft; 1.3.0 is what was submitted). Checked against these official pages on 2026-12-31; the form itself
is visible only with a developer account, so compare again before submitting:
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
| Screenshots, 1280×800 | English: `store/screenshot-en.png`, `store/screenshot-en-list.png`. Japanese: `store/screenshot-ja.png`, `store/screenshot-ja-list.png` |
| Small promo tile, 440×280 | `store/promo-440x280.png` |
| Privacy policy URL | https://github.com/ayneg/ai-tab-unread/blob/main/PRIVACY.md |
| Support URL | https://github.com/ayneg/ai-tab-unread/issues |

The short description comes from `public/_locales/`, which also makes the
Japanese listing available. The screenshots show
the real extension in real Chrome on demo pages with made-up titles. They
were taken with the released 1.3.0 package.

### Description (English)

> See which AI tab needs you.
>
> When several AI agents work in different tabs, it is hard to tell which one
> has finished. AI Tab Unread puts a small dot on the tab icon:
>
> • Green: the AI is working
> • Yellow: it is waiting for your permission or answer (Claude Code only)
> • Red: it finished while you were not looking
> • No dot: idle, or already viewed
>
> The red dot stays until you view the tab. Then the original icon comes back.
>
> Works with Claude Code on the web and Cursor Web Agents. Claude chat is
> experimental. ChatGPT is optional and experimental: off unless you turn it on.
>
> Optional: a desktop notification when a run ends while you are not looking.
> Off unless you turn it on. It shows the conversation's name and the service;
> the name can be turned off, and so can each service.
>
> The toolbar icon shows how many conversations are unread. Click it for the list
> and go straight to the tab.
>
> Asks first: after installation a page explains what is examined, and the
> extension does nothing until you agree. You can withdraw at any time from the
> toolbar icon.
>
> What it examines on these pages: button labels, page attributes,
> the page address, the page title, in Claude Code the session's heading and its sidebar entry, and the tab icon, only to show the dot, the list
> and the notification. A button label can contain a conversation title. It does not read the
> text of your conversations. Nothing is sent. Stored in your browser only:
> your choices and, for each conversation with a red dot, a code made from its
> address (a one-way hash) and the time, so that the dot survives a restart. No
> account is needed.
>
> If a site changes its page, the dots may stop working until an update.
>
> Unofficial. Not affiliated with, endorsed by or sponsored by Anthropic,
> Anysphere or OpenAI.

### 説明（日本語）

> 終わった AI のタブが、ひと目でわかります。
>
> いくつものタブで AI に作業を任せていると、どれが終わったのかわかりにくくなります。
> AI Tab Unread は、タブのアイコンに小さな点を付けます。
>
> ・緑：AI が作業中
> ・黄：許可や回答を待っている（Claude Code のみ）
> ・赤：見ていない間に完了
> ・点なし：待機中、または確認済み
>
> 赤い点はタブを見るまで残り、見ると元のアイコンに戻ります。
>
> Claude Code（Web 版）と Cursor Web Agents で使えます。Claude チャットは試験的な対応です。
> ChatGPT も任意で使えます（試験的、初期設定はオフ）。
>
> 見ていない間に作業が終わったとき、デスクトップ通知でも知らせられます（任意、初期設定はオフ）。通知には
> 会話の名前とサービス名が出ます。名前は出さない設定にでき、サービスごとに止めることもできます。
>
> ツールバーのアイコンに未読の件数が出ます。押すと一覧が開き、そのタブへ移れます。
>
> インストール後に、調べる情報を説明する画面が開きます。同意するまで何も調べません。同意はツールバーの
> アイコンからいつでも取り消せます。
>
> これらのページで調べるのは、ボタンのラベル、ページの属性、ページのアドレスとタイトル、Claude Code ではセッションの見出しとサイドバーの選択中の項目、タブのアイコンです。
> 点、一覧、通知を表示するためだけに使います。ボタンのラベルには会話のタイトルが含まれることが
> ありますが、会話の本文は読み取りません。データは送信しません。ブラウザの中にだけ、同意の選択と、
> 赤い点が付いた会話ごとの符号（アドレスから作る、元に戻せないハッシュ）と時刻を保存し、再起動の後に
> 赤い点を戻します。登録は不要です。
>
> サイトの画面が変わると、更新するまで点が出なくなることがあります。
>
> 非公式のツールです。Anthropic、Anysphere、OpenAI とは関係ありません。

## Privacy fields

**Single purpose**
> Show on the tab icon whether an AI assistant in that tab is working or has
> finished while the user was not looking, and help the user get back to that tab.

**Host permission justification** (one field for all sites)
> The content script runs on claude.ai, cursor.com/agents and cursor.com/projects
> (also on www.cursor.com) to detect whether a run is in progress, from interface
> markers such as a "Stop" button or the aria-busy attribute, and to draw the dot
> on that page's tab icon. It examines nothing until the user has agreed on the
> extension's consent page. chatgpt.com is an optional host permission: requested
> only when the user turns ChatGPT on, used for the same purpose, and removed when
> it is turned off or consent is withdrawn. The extension runs on no other site.

**`storage` justification**
> Stores, on the device only, whether the user has agreed to or declined the data
> use described on the consent page, the notification settings, and for each
> conversation with a red dot a shortened one-way hash of its id and a time, so
> that the dot can be restored after a reload or restart. An entry is deleted when
> the conversation is viewed, after 30 days, or when consent is withdrawn.

**`notifications` justification** (optional permission)
> Requested only when the user turns notifications on on the extension's page.
> Shows a notification when a run has ended in a tab the user is not looking at.
> It contains the conversation's name from the page (can be turned off), the
> service name and a fixed sentence.

**`scripting` justification** (optional permission)
> Requested together with chatgpt.com, only when the user turns ChatGPT on on the
> extension's page. It registers the extension's own packaged content script for
> chatgpt.com, where it does the same as on the other pages. Turning ChatGPT off
> or withdrawing consent stops it and removes the permission.

**Remote code:** No. All code is in the package.

**Data usage.** The [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
requires disclosure even when data is processed only on the device. Read each
definition in the form, then:

| Category | Answer | Reason |
| --- | --- | --- |
| Website content | Yes | button labels, page attributes, the page title and, in Claude Code, the session's heading and sidebar entry are examined in memory; the title or heading is shown to the user as the conversation's name |
| Web history | Yes, unless the form's own definition excludes the current address | the FAQ counts the addresses a browser visits as browsing activity; the address of the open page is used in memory; for unread conversations a hash of the id and a time are stored on the device |
| All others | No | not examined |

Certify the three statements (no sale, no unrelated use, no credit use): all
are true, because nothing leaves the browser.

**Consent.** Needed, and built in since 1.0.2:
- [Disclosure Requirements](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements):
  a product that handles any user data must prominently disclose it and obtain
  affirmative, informed consent.
- [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq): "handle" includes using (2); on-device processing has to
  be disclosed (3); website content and addresses are user data (4); the
  disclosure and a specific agreeing action must be in the product's own
  interface, and the store description does not satisfy this (10).
- The [troubleshooting page](https://developer.chrome.com/docs/webstore/troubleshooting)
  ("Purple Nickel") says a prominent disclosure in the listing is sufficient. The
  two pages disagree; this extension follows the stricter one.

## Notes for the reviewer

> After installation a consent page opens. Choose "Agree and turn on"; until then
> the extension does nothing. ChatGPT and notifications are optional.
> Needs a Claude account with Claude Code on the web:
> 1. Open https://claude.ai/code and start a task of about a minute. A green dot
> appears on the tab icon.
> 2. Switch to another tab until it ends. The dot turns red.
> 3. Return to the tab. The dot disappears.
> Consent can be withdrawn from the toolbar icon.

## Policy check, 2026-12-31

| Requirement | State |
| --- | --- |
| Narrow single purpose, clearly described | Met: one function |
| Narrowest permissions | Met: `storage` for the consent choice and the unread entries, `notifications`, `scripting` and `chatgpt.com` only on request, five match patterns on three hosts |
| No remotely hosted code | Met: checked by `npm run package` |
| Privacy fields, policy and behavior agree | Met: texts agree, the policy for 1.3.0 is on `main` |
| Limited Use statement on a public page | Met: in `PRIVACY.md` |
| Disclosure and consent in the product | Met since 1.0.2: consent page, off until agreed, can be withdrawn |
| Accurate listing, no misleading claims or keyword spam | Unchecked services are labelled |
| No infringement or impersonation | Own icon; other names used only to say where it works |
| Icon 128 px PNG with 96 px artwork; screenshot 1280×800 | Met |

## Needs the owner
The form can be filled in and submitted only by the owner of the developer
account: package, listing texts, images, privacy fields, then "Submit for review".
