# Privacy policy / プライバシーポリシー

Last updated / 最終更新: 2027-01-02

**English** | [日本語](#日本語)

This policy describes version 1.3.0 and later. AI Tab Unread does not send, sell
or share any data. In this browser it stores your choices and which
conversations have a red dot. To do its job it
examines a small amount of page information in the tab's memory, described
below. It runs only inside tabs on `https://claude.ai/*`,
`https://cursor.com/agents*`, `https://cursor.com/projects*` and the same two on
`www.cursor.com`, and on `https://chatgpt.com/*` only if you turn that on.

- **Nothing is sent.** There is no server, analytics, telemetry or remote code.
  The only thing the extension loads is the page's own tab icon, to draw the
  dot on it. The browser may take it from its cache or request it again from
  the address the page gives.
- **Your consent comes first.** After installation a page explains what is
  examined. Until you agree, the extension does not look at any page. You can
  withdraw at any time from the toolbar icon: it stops at once in every open tab
  and puts the original icons back.
- **What is stored, only in this browser.** In the extension's local storage:
  whether you agreed or declined, your notification settings, and for each conversation with a red dot a code
  and the time of the entry. The dot comes back from this after a reload or a
  restart. The code is a one-way hash (SHA-256, shortened) of the site and the
  conversation's id from the address. The address cannot be read from it, but
  someone who has access to this browser profile and already knows an address
  could check whether it matches. Titles, addresses and text are not stored, nor
  whether an AI is working or waiting.
- **When it is deleted.** An entry is deleted when you view the conversation, and
  all of them, and the notification settings, at once when you withdraw consent. The
  extension's page also lets you delete those without an open tab. Entries older than 30 days no
  longer count and are deleted the next time Chrome or the extension starts.
  Removing the extension deletes everything.
- **ChatGPT is optional.** The extension has no access to `chatgpt.com` until you
  turn it on on the extension's page and Chrome's permission prompt is accepted.
  Everything in this policy then applies there too, and that it is on is stored
  in this browser. Turning it off or withdrawing consent stops it at once in
  every open tab and removes the permission.
- **Notifications are optional.** They are off until you turn them on on the
  extension's page and Chrome's permission prompt is accepted. A notification
  shows the service ("Claude", "Cursor" or "ChatGPT"), that a run has ended and, unless you turn
  that off, the conversation's name. Your system may keep it in its notification list, and
  others may see it when you share your screen. To report an ended run and to find
  the tab when you click, the tab passes the code described above, the name, a tab number
  and the times at which the run started and ended to the extension's own background script. The name is used once, to show the notification. The rest is kept in
  memory until the browser closes or consent is withdrawn. Turning notifications
  off or withdrawing consent removes the permission and those shown.
- **What it looks at, and why.** To tell whether the AI is working or, in Claude Code, waiting for you: whether a prompt for you is open (a page attribute), whether a
  "Stop" button or a "running" mark exists, attributes such as `aria-busy`, `data-is-streaming` and `data-talvt-turn-state`,
  and whether a message box is present. To find a "Stop" button it compares the
  accessibility labels of the page's buttons with a fixed pattern, in memory. A
  site may put a conversation title into such a label; labels are not kept,
  copied or sent. The page address is used in memory to choose the markers for
  the site and to tell conversations apart; of it, only the code above is stored.
- **Names of conversations.** The page's title is read in memory to show the name in notifications
  and in the list on the extension's page. For that list, the page asks the open tabs
  which conversation they show. In a session of Claude Code on the web the title does not hold the name, so since 1.4.1 the session's
  heading is read instead. It, or a project's title, is compared with the first line of the current entry in the sidebar. Other entries are not read.
  Names are not stored or sent by the extension.
- **What it does not read.** Conversation text, account details, cookies or
  tokens.
- **What it changes.** Only the page's tab icon, which is restored when the dot
  goes away.
- **Permissions.** Running on the pages above, `storage` for the
  entries described above, `notifications` only if you turn them on, and access to
  `chatgpt.com` with `scripting`, which starts the extension there, only if you turn
  ChatGPT on.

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

この内容はバージョン 1.3.0 以降のものです。AI Tab Unread は、データの送信、販売、共有をしません。このブラウザの中に、
同意の選択と、赤い点が付いた会話の記録を保存します。点を表示するために、以下に示すわずかな画面情報をタブのメモリ上で調べます。動作するのは
`https://claude.ai/*`、`https://cursor.com/agents*`、`https://cursor.com/projects*`（後の2つは `www.cursor.com` も同じ）のタブと、
オンにした場合だけ `https://chatgpt.com/*` のタブの中だけです。

- **送信しません。** サーバー、解析、テレメトリ、リモートコードはありません。読み込むのは、点を描くための
  ページ自身のタブアイコンだけです。ブラウザがキャッシュを使う場合と、ページが指定する場所から
  再取得する場合があります。
- **先に同意を確認します。** インストール後に、調べる情報を説明する画面が開きます。同意するまで、ページは一切
  調べません。同意はツールバーのアイコンからいつでも取り消せます。取り消すと、開いているすべてのタブで
  すぐに停止し、元のアイコンに戻ります。
- **保存するもの（このブラウザの中だけ）。** 拡張機能用ストレージに、同意したかどうかと、通知の設定と、赤い点が付いた会話ごとの
  符号と記録した時刻を保存します。再読み込みや再起動の後に赤い点を戻すために使います。符号は、サイトの種類と
  アドレスに含まれる会話の ID から作るハッシュ（SHA-256 を短くしたもの）です。符号からアドレスは読み取れませんが、
  このブラウザのプロファイルを開くことができ、アドレスをすでに知っている人は、一致するかどうかを確かめられます。
  タイトル、アドレス、本文、AI が作業中か待機中かは保存しません。
- **削除する時期。** 会話を見ると、その記録を削除します。同意を取り消すと、すべての記録と通知の設定をすぐに削除します。拡張機能の画面で、
  開いているタブがない記録を削除することもできます。30日を
  過ぎた記録は使わず、次に Chrome か拡張機能が起動したときに削除します。拡張機能を削除すると、すべて消えます。
- **ChatGPT は任意です。** 拡張機能の画面でオンにし、Chrome の確認で許可するまで、`chatgpt.com` には
  アクセスできません。オンにすると、この内容がすべて `chatgpt.com` にも当てはまり、オンにしたことをこのブラウザの中に
  保存します。オフにするか同意を取り消すと、開いているすべてのタブですぐに停止し、権限を取り除きます。
- **通知は任意です。** 拡張機能の画面でオンにし、Chrome の確認で許可するまで、通知は出ません。通知に表示するのは、
  サービス名（「Claude」「Cursor」「ChatGPT」）と、作業が終了したことと、会話の名前です。名前は表示しない設定にもできます。
  OS の通知一覧に残ることや、画面共有で見えることがあります。
  終了を知らせ、クリックしたときに元のタブを探すため、上記の符号、会話の名前、タブの番号、作業の開始と終了の時刻を、タブから拡張機能自身の
  バックグラウンド処理へ渡します。名前は通知の表示に一度使うだけです。ほかはメモリ上だけに置き、ブラウザを閉じるか同意を取り消すと消えます。通知を
  オフにするか同意を取り消すと、通知の権限と表示中の通知を取り除きます。
- **調べるものと目的。** AI が作業中か、Claude Code があなたの対応を待っているかを判定するため、確認画面の目印（ページの属性）の有無、「停止」ボタンや「作業中」の目印の有無、`aria-busy` や
  `data-is-streaming`、`data-talvt-turn-state` などの属性、入力欄の有無を調べます。「停止」ボタンを探すため、ボタンの読み上げ用ラベルを
  メモリ上で固定のパターンと比べます。サイトによってはラベルに会話のタイトルが含まれることがありますが、
  保持、複製、送信はしません。ページのアドレスは、サイトに合う目印を選び、会話を区別するために、
  メモリ上で使います。保存するのは上記の符号だけです。
- **会話の名前。** 通知と、拡張機能の画面にある未読の一覧に名前を表示するため、ページのタイトルをメモリ上で読みます。
  Claude Code の Web 版のセッションではタイトルに名前がないため、1.4.1 以降は代わりに見出しを読みます。見出し（プロジェクトではタイトル）は、サイドバーの選択中の項目の1行目と照合します。ほかの項目は読みません。
  一覧を表示するときは、開いているタブに、どの会話を表示しているかを問い合わせます。名前は保存も送信もしません。
- **読み取らないもの。** 会話の本文、アカウント情報、Cookie、トークン。
- **変更するもの。** ページのタブアイコンだけです。点が消えるときに元へ戻します。
- **権限。** 上記のページでの動作と、上記の保存のための `storage` と、オンにした場合だけ `notifications` です。
  ChatGPT をオンにした場合だけ、`chatgpt.com` へのアクセスと、そこで動作を始めるための `scripting` も使います。

調べた情報の取り扱いは、[Chrome ウェブストアのユーザーデータポリシー](https://developer.chrome.com/docs/webstore/program-policies/policies)
（「限定的な使用」の要件を含む）に従います。

配布しない開発版には、求めに応じてビルド番号と判定状態をコンソールに表示する機能があります。アドレス、ラベル、
ページの本文は表示しません。

内容を変更した場合は、日付を更新してここに掲載します。ご質問はこのリポジトリの Issue へお寄せください。
会話の内容やアカウント情報は書かないでください。
