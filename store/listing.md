# App Store 掲載情報（日本語・案）

**仮置き**: アプリ名・サブタイトル・カテゴリは審査前に変えられる。変えるときは App Store Connect の入力欄を直すだけ。

| 項目 | 内容 | 文字数の上限 |
|---|---|---|
| アプリ名 | カルガモパズル - すべる行列のパズル | 30 字 |
| サブタイトル | カルガモの行列を滑らせて光るマスをうめよう | 30 字 |
| カテゴリ（主） | ゲーム → パズル | |
| カテゴリ（副） | ゲーム → ボード | |
| 年齢レーティング | 4+（下の回答案） | |
| 価格 | 無料（広告つき） | |
| サポート URL | https://github.com/masato-masa/snake-puzzle/issues | |
| マーケティング URL | https://masato-masa.github.io/snake-puzzle/ （任意） | |
| プライバシーポリシー URL | https://masato-masa.github.io/snake-puzzle/privacy.html | |
| 著作権 | 2026 masato-masa | |

## キーワード（100 字以内、カンマ区切り、スペースなし）

```
パズル,カルガモ,かるがも,ヒヨコ,スライド,脳トレ,頭の体操,ひとり遊び,暇つぶし,ロジック,手順,最短,かわいい
```

## プロモーション用テキスト（170 字以内・いつでも変更可）

```
カルガモの行列をスワイプすると、ぶつかるまでスーッと滑る。体は通った道についてくる。光るマスをぜんぶカルガモの行列でうめたらクリア。かんたんな 1 手から、頭をひねる手順まで、100 面＋α。
```

## 説明文（4000 字以内）

```
カルガモパズルは、カルガモの行列を滑らせて光るマスをうめる、ひとり用のパズルです。

■ ルール
・カルガモの行列をスワイプすると、その向きへ、何かにぶつかるまで滑ります。
・体は頭の通った道をなぞってついてきます。
・光るマスを、ぜんぶカルガモの行列でおおえばクリアです。
・岩・ほかの行列・盤の端で止まります。砂の上ではそこで止まります。
・スイッチにカルガモの行列が乗っている間だけ、同じ色の扉が開きます。穴に入ると、もう 1 つの穴から出てきます。

■ 特長
・1 面ごとに「気づき」がひとつ。手筋の順に並べた 100 面と、その先の自動で作られるステージ。
・どの面も解けることをコンピュータで確かめてあります。
・ヒントで、今の形から最短でクリアする 1 手を教えてくれます。「ひとつ戻す」「やり直し」も自由。
・やわらかい音と BGM、触覚フィードバック。
・ログイン不要・通信なしで遊べます（広告の表示時のみ通信）。

■ 広告について
無料で遊べるよう、画面の下にバナー広告を表示し、ステージクリア後にも広告を表示することがあります（ゲーム中の盤面やボタンには重なりません）。ヒントは 1 ステージに 3 回まで無料です。4 回目からは、動画広告（リワード広告）を見ると使えます（見るかどうかは自分で選べます）。
```

## 年齢レーティングの回答案（App Store Connect の質問票）

すべて「なし」、以下だけ確認。

| 質問 | 回答 |
|---|---|
| 暴力・ホラー・性的・薬物・ギャンブル（疑似含む）・誹謗 | なし |
| ユーザー生成コンテンツ・チャット・ウェブ無制限アクセス | なし |
| 広告（アプリ内で第三者広告を表示） | あり（質問票に「広告」の欄があれば。年齢制限なしの広告のみ） |
| 結果 | 4+ |

AdMob 側でも「広告の内容フィルタ」を「全年齢（G）」にしておく（SUBMIT.md）。

## App のプライバシー（データの使い方）回答案

App Store Connect → アプリのプライバシー。**「はい、データを収集します」** を選び、次のとおり。

| データの種類 | 収集 | ユーザーに紐づく | トラッキングに使う | 目的 |
|---|---|---|---|---|
| 識別子 → デバイス ID（IDFA） | する | いいえ | **はい** | サードパーティ広告 |
| 使用状況データ → 広告データ（広告の表示・タップ） | する | いいえ | **はい** | サードパーティ広告 |
| 診断 → パフォーマンスデータ / クラッシュデータ | する（AdMob SDK が自動収集） | いいえ | いいえ | アプリの機能（広告の不正防止・分析） |
| 位置情報 → おおよその位置 | する（IP から。AdMob） | いいえ | いいえ（広告配信のみなら「サードパーティ広告」） | サードパーティ広告 |
| それ以外（連絡先・購入履歴・ユーザーコンテンツなど） | しない | | | |

迷ったら「AdMob の公式ガイド『App Store のデータ開示』」の一覧（https://support.google.com/admob/answer/10337795）に合わせる。本アプリ自身は何も外へ送らない。

## 審査員へのメモ（App Review Information → Notes）

```
This is a offline-capable logic puzzle game with its own procedurally generated levels (deterministic, solver-verified), native haptics, original art and sound. No login is required.
Ads: Google AdMob banner ads are shown in a fixed strip at the bottom of the screen (reserved so they never overlap the board or buttons), and interstitial ads only after clearing a stage (from stage 4, every 3 clears), never during play. The app shows the UMP consent form where required and the App Tracking Transparency prompt on first launch. The game is fully playable if tracking is denied. Hints: each stage includes 3 free hints; from the 4th hint in a stage, the player can choose to watch an optional rewarded video ad (Google AdMob) to get another hint. Nothing happens unless the player taps the hint button and agrees, and if no ad is available the hint is simply given for free.
No demo account is needed.
```

## 「カルガモパズルと違う点」ではなく「審査で突っ込まれそうな点」

| 点 | 対策 |
|---|---|
| 4.2 Web ラッパー | 上の審査メモで、独自の生成ロジック・触覚・広告・同意を説明。スクリーンショットは実機の見た目 |
| 4.3 類似アプリ | 説明文・画像は独自のもの。meowdoku などの名前を出さない |
| ホーム右下の「テスト用」ボタン | 対応済み（アプリ用ビルドでは非表示。Web 版には残る） |
| 外部フォント（Google Fonts） | 通信できないと既定フォントになるだけで動作に支障なし。完全オフラインにするなら今後フォントを同梱 |
