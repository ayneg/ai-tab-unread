# Privacy policy / プライバシーポリシー

Last updated / 最終更新: 2026-12-25

**English** | [日本語](#日本語)

AI Tab Unread does not send, store, sell or share any data. To do its job it
examines a small amount of page information in the tab's memory, described
below. It runs only inside tabs on `https://claude.ai/*`,
`https://cursor.com/agents*` and `https://www.cursor.com/agents*`.

- **Nothing is sent.** There is no server, analytics, telemetry or remote code.
  The only thing the extension loads is the page's own tab icon, to draw the
  dot on it. The browser may take it from its cache or request it again from
  the address the page gives.
- **Nothing is stored.** No extension storage, cookies or local storage. The
  state is kept in the tab's memory and is lost on reload.
- **What it looks at, and why.** To tell whether the AI is working, it checks
  interface markers only: whether a "Stop" button exists, attributes such as
  `aria-busy` and `data-is-streaming`, and whether a message box is present. To find a "Stop" button it compares the accessibility labels
  of the page's buttons with a fixed pattern, in memory. A site may put a
  conversation title into such a label; labels are not kept, copied or sent.
  The page address is used in memory to tell conversations apart.
- **What it does not read.** Conversation text, account details, cookies or
  tokens.
- **What it changes.** Only the page's tab icon, which is restored when the dot
  goes away.
- **Permissions.** None beyond running on the pages above.

The extension's use of any information it examines complies with the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies),
including the Limited Use requirements.

The development build, which is not distributed, can print its build number and
the detected state to the page's console on request. It prints no address, label
or page text.

If this policy changes, the new version is published here with a new date.
Questions: open an issue in this repository, without conversation text or
account details.

## 日本語

AI Tab Unread は、データの送信、保存、販売、共有をしません。点を表示するために、以下に示すわずかな画面情報を
タブのメモリ上で調べます。動作するのは
`https://claude.ai/*`、`https://cursor.com/agents*`、`https://www.cursor.com/agents*` のタブの中だけです。

- **送信しません。** サーバー、解析、テレメトリ、リモートコードはありません。読み込むのは、点を描くための
  ページ自身のタブアイコンだけです。ブラウザがキャッシュを使う場合と、ページが指定する場所から
  再取得する場合があります。
- **保存しません。** 拡張機能のストレージ、Cookie、ローカルストレージは使いません。状態はタブのメモリの中だけに
  あり、再読み込みで消えます。
- **調べるものと目的。** AI が作業中かどうかを判定するため、画面上の目印だけを調べます。「停止」ボタンの有無、`aria-busy` や `data-is-streaming` などの属性、
  入力欄の有無を調べます。「停止」ボタンを探すため、ボタンの読み上げ用ラベルをメモリ上で固定の
  パターンと比べます。サイトによってはラベルに会話のタイトルが含まれることがありますが、保持、複製、送信は
  しません。ページのアドレスは、会話を区別するためにメモリ上でだけ使います。
- **読み取らないもの。** 会話の本文、アカウント情報、Cookie、トークン。
- **変更するもの。** ページのタブアイコンだけです。点が消えるときに元へ戻します。
- **権限。** 上記のページで動作すること以外の権限は要求しません。

調べた情報の取り扱いは、[Chrome ウェブストアのユーザーデータポリシー](https://developer.chrome.com/docs/webstore/program-policies/policies)
（「限定的な使用」の要件を含む）に従います。

配布しない開発版には、求めに応じてビルド番号と判定状態をコンソールに表示する機能があります。アドレス、ラベル、
ページの本文は表示しません。

内容を変更した場合は、日付を更新してここに掲載します。ご質問はこのリポジトリの Issue へお寄せください。
会話の内容やアカウント情報は書かないでください。
