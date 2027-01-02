# AI Tab Unread

**English** | [日本語](#日本語)

A Chrome extension that puts a small dot on the tab icon of your AI tabs, so
you can see which one is working and which one finished while you were looking
elsewhere.

![Browser tabs with a green dot and a red dot on their icons](store/screenshot-en.png)

| Dot | Meaning |
| --- | --- |
| green | the AI is working |
| yellow | it is waiting for you: a permission, a question with choices or a plan (Claude Code on the web only) |
| red | it finished while you were **not** looking |
| none | idle, already viewed, or state unknown |

The red dot stays until you view the tab, even if another run starts. Then the
site's original icon comes back. Yellow stays until you have answered, also while you view the tab, and is shown
instead of red if both apply.

## Supported services

| Service | Pages | Status |
| --- | --- | --- |
| Claude Code on the web | `claude.ai/code` | Main scenario checked on the live site. Yellow is new in 1.4.0: checked on the live site for a question with choices; for a permission and a plan only its marker was recorded there. Projects: since 1.4.2 each counts on its own; only the project's own work is shown, not that of its threads |
| Cursor Web Agents | `cursor.com/agents` | Main scenario checked on the live site, Japanese UI. English UI not checked yet |
| Cursor Projects | `cursor.com/projects` | New in 1.0.3: green while the main agent or any of its workers runs. Reported working on the live site by the maintainer; details in the checklist |
| Claude chat | rest of `claude.ai` | Experimental: not checked on the live site |
| ChatGPT | `chatgpt.com` | New in 1.2.0, optional and experimental: off until you turn it on from the toolbar icon. Reported working on the live site by the maintainer (Japanese UI, also with Thinking and search); details in the checklist |

"Main scenario" means: green while working, red after finishing in the
background, gone when you return. Every check, with its date and Chrome
version, is in the [live-site checklist](docs/E2E-CHECKLIST.md).

The extension relies on markers in each site's page. If a site changes them,
the dots can stop working until the extension is updated.

## Install

Requires Chrome 120 or later.

1. Download `ai-tab-unread-<version>.zip` from the [Releases page](https://github.com/ayneg/ai-tab-unread/releases) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the unzipped folder.
4. Read the page that opens. Tick ChatGPT and notifications if you want them, choose **Agree and turn on**, and allow what Chrome then asks for. Until you agree the extension does nothing and shows "!" on its toolbar icon.
5. Reload any Claude, Cursor or ChatGPT tabs that were already open.

Everything can be changed later on the same page: click the toolbar icon.

To check the download, compare its SHA-256 with the `.sha256` file next to it:
`shasum -a 256 ai-tab-unread-*.zip`.

## Good to know

- "Red" means the extension saw a run end in this tab and you have not looked
  since. It does not mean the task succeeded, and it is not the service's own
  read state. If you press stop and leave before the page has stopped, that is
  marked too.
- If the page state is unclear, no dot is shown. A missed dot is preferred over
  a wrong one. A run already in progress when the page opens and ending within
  10 seconds is not marked.
- Red dots come back after a reload, a restart of Chrome or an update (1.0.4 and
  later), and go away in every tab of the conversation when you view one of
  them. After a restart Chrome loads the tabs one after another, so the
  dots take a while to appear; a tab that Chrome does not load gets none. What finished while Chrome was closed is
  not marked.
- Optional since 1.1.0: a desktop notification when a run ends while you are not
  looking. Turn it on from the toolbar icon. Since 1.3.0 it shows the
  conversation's name if the page gives one (since 1.4.1 also for Claude Code on the web; can be turned off), and each
  service can be silenced on its own, for example if you use its own notifications. Clicking
  it goes to the tab. If none appear, check your system's notification settings
  for Chrome.
- Since 1.3.0 the toolbar icon shows how many conversations are unread. Click it
  for the list, and an entry to go to its tab. Unread conversations without an
  open tab are only counted, because no address or name is stored; you can mark them as read there.
- Chrome slows down tabs that have been hidden for more than 5 minutes, so the
  red dot can come up to about a minute late there.

## Privacy

Nothing is sent. The extension looks at a page only after you have agreed, and
you can withdraw from the toolbar icon. Your choice, and a code (one-way hash) and time for each
conversation with a red dot, are stored in this browser only; that is what the
`storage` permission is for. The `notifications` permission is requested only if
you turn notifications on, and access to `chatgpt.com` with the `scripting`
permission only if you turn ChatGPT on. It only runs on the pages listed
above, looks at interface markers such as a "Stop" button and at the conversation's name
(the page's title; in Claude Code the heading and the sidebar's current entry), and
does not read conversation text. Names of conversations are shown, not stored.
Details: [PRIVACY.md](PRIVACY.md).

## Development

Node.js 22.13 or later.

```sh
npm ci --ignore-scripts
npm run check       # typecheck, lint, tests, both builds
npm run e2e:local   # release build in real Chrome on artificial pages, offline
npm run build:dev   # dist-dev/: adds diagnostics for live checks
npm run package     # release/: zip and SHA-256, from a clean commit only
```

```
src/core/       state machine, favicon badge and restore, page observer
src/adapters/   the markers used for each site
src/consent/    consent page and the gate in front of the detection
src/entrypoints content script, consent page, opening it after installation
src/dev/        diagnostics, development build only
poc/            standalone page to try the dot without any AI site
tests/          unit tests on artificial pages
scripts/        build, packaging, real-Chrome test, marker discovery
```

Adding a site needs a recording of its real page: see the
[checklist](docs/E2E-CHECKLIST.md). Please do not post conversation text,
account names or conversation URLs in issues.

## License

[MIT](LICENSE). Not affiliated with, endorsed by or sponsored by Anthropic,
Anysphere or OpenAI. "Claude", "Cursor" and "ChatGPT" are trademarks of their respective owners.

---

## 日本語

AI のタブのアイコンに小さな点を付ける Chrome 拡張機能です。どのタブが作業中で、
どのタブが見ていない間に終わったのかが、タブの並びを見るだけでわかります。

![タブのアイコンに緑の点と赤い点が付いた画面](store/screenshot-ja.png)

| 点 | 意味 |
| --- | --- |
| 緑 | AI が作業中 |
| 黄 | あなたの対応を待っている：許可、選択式の質問、計画の承認（Claude Code の Web 版のみ） |
| 赤 | **見ていない間に**完了した |
| なし | 待機中、確認済み、または状態が不明 |

赤い点は、次の作業が始まっても、タブを見るまで残ります。タブを見ると元のアイコンに戻ります。
黄色い点は、タブを見ても、対応するまで残ります。赤と重なるときは黄を表示します。

### 対応サービス

| サービス | 対象ページ | 状況 |
| --- | --- | --- |
| Claude Code（Web 版） | `claude.ai/code` | 主要な動作を実際の画面で確認済み。黄は 1.4.0 で追加。選択式の質問は実際の画面で確認済み。許可と計画の承認は、実際の画面では目印の記録だけ。プロジェクトは 1.4.2 以降、1つずつ区別する。表示するのはプロジェクト本体の作業だけで、スレッドの作業は対象外 |
| Cursor Web Agents | `cursor.com/agents` | 主要な動作を実際の画面で確認済み（日本語表示）。英語表示は未確認 |
| Cursor Projects | `cursor.com/projects` | 1.0.3 で追加。親か子のエージェントが1つでも作業中なら緑。実際の画面で動作したと管理者が報告（詳細はチェックリスト） |
| Claude チャット | 上記以外の `claude.ai` | 試験的。実際の画面では未確認 |
| ChatGPT | `chatgpt.com` | 1.2.0 で追加。任意で試験的。ツールバーのアイコンからオンにするまで動かない。実際の画面で動作したと管理者が報告（日本語表示、Thinking と検索を含む。詳細はチェックリスト） |

「主要な動作」とは、作業中は緑、見ていない間に完了すると赤、タブに戻ると消える、の3つです。
確認した日付と Chrome のバージョンは[チェックリスト（英語）](docs/E2E-CHECKLIST.md)にあります。

判定には各サイトの画面上の目印を使っています。サイトの画面が変わると、更新するまで点が出なくなることがあります。

### インストール

Chrome 120 以降が必要です。

1. [Releases ページ](https://github.com/ayneg/ai-tab-unread/releases)から `ai-tab-unread-<version>.zip` をダウンロードして展開します。
2. `chrome://extensions` を開き、**デベロッパーモード**をオンにします。
3. **パッケージ化されていない拡張機能を読み込む**を押し、展開したフォルダを選びます。
4. 開いた画面を読みます。ChatGPT と通知も使う場合はチェックを入れ、**同意してオンにする**を押し、Chrome の確認で許可します。同意するまで拡張機能は何もせず、ツールバーのアイコンに「!」が付きます。
5. すでに開いている Claude、Cursor、ChatGPT のタブを再読み込みします。

設定は、ツールバーのアイコンを押すと開く同じ画面で、後から変えられます。

ダウンロードしたファイルは、`shasum -a 256 ai-tab-unread-*.zip` の結果を `.sha256` ファイルと比べて確認できます。

### 知っておいてほしいこと

- 赤は「このタブで作業が終わったのを拡張機能が検知し、まだ見ていない」という意味です。作業の成功や、
  サービス側の既読状態を示すものではありません。停止を押し、画面が止まる前にタブを離れた場合も赤になります。
- 状態がはっきりしないときは点を出しません。誤って出すより、出さないほうを優先しています。ページを開いた時点で
  すでに作業中で、10秒以内に終わった場合は赤になりません。
- 赤い点は、再読み込み、Chrome の再起動、更新の後も戻ります（1.0.4 以降）。会話を見ると、同じ会話のすべてのタブで
  消えます。再起動の後は Chrome がタブを順に読み込むため、点が戻るまで少しかかります。Chrome が読み込まないタブには付きません。
  Chrome を閉じている間に終わった作業には、点は付きません。
- 1.1.0 以降は、見ていない間に作業が終わったとき、デスクトップ通知も出せます（任意）。ツールバーのアイコンから
  オンにします。1.3.0 以降は、ページからわかる場合に会話の名前も出します（Claude Code の Web 版は 1.4.1 以降。オフにできます）。サービスごとに通知を
  止めることもできます（サービス自身の通知を使う場合など）。クリックするとそのタブへ移ります。表示されないときは、OS の通知設定で
  Chrome を確認してください。
- 1.3.0 以降は、ツールバーのアイコンに未読の件数が出ます。押すと一覧が開き、選ぶとそのタブへ移ります。アドレスや名前は
  保存しないため、開いているタブがない未読は件数だけを表示します。そこで既読にできます。
- 5分以上隠れているタブは Chrome が動作を抑えるため、赤い点が1分ほど遅れることがあります。

### プライバシー

データは送信しません。ページを調べるのは同意した後だけで、同意はツールバーのアイコンから取り消せます。
このブラウザの中に、この選択と、
赤い点が付いた会話ごとの符号（元に戻せないハッシュ）と時刻を保存します。`storage` 権限はそのために使います。
`notifications` 権限は、通知をオンにしたときだけ求めます。`chatgpt.com` での動作と `scripting` 権限は、ChatGPT をオンにしたときだけ求めます。上の対象ページだけで動き、「停止」ボタンなどの
画面上の目印と、会話の名前（ページのタイトル。Claude Code では見出しとサイドバーの選択中の項目）を調べます。会話の本文は読み取りません。会話の名前は表示するだけで、保存しません。
詳細は [PRIVACY.md](PRIVACY.md) をご覧ください。

### ライセンス

[MIT](LICENSE)。Anthropic、Anysphere、OpenAI とは無関係の非公式ツールです。「Claude」「Cursor」「ChatGPT」は各社の商標です。
