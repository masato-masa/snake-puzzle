# ヘビパズル（snake-puzzle）

ヘビをスワイプすると、ぶつかるまで滑る。体は頭の通った道をなぞる。光るマスをすべてヘビの体で覆えばクリア。
**2026-12-08 に Expo 製から、にゃんどく（`masato-masa/nyandoku`）と同じ構成（Vite + React 19 + TypeScript → Capacitor）に作り直した。**
ゲームロジック（`src/engine/`・`src/levels/`）は旧版のまま。画面・ステージ管理・音・広告・iOS 化はにゃんどくの写し。
旧 Expo 版は `brushup` ブランチに残っている（作業の正は `main`）。

## 最優先の運用ルール

- **開発中に音を出さない。** ゲームは必ず `?mute` を付けて開く（dev・公開版・Playwright すべて）。
- **修正したら `npm run deploy` で GitHub Pages に反映する**（`npm run build` のあと。`gh-pages` へ orphan commit）。
- **ステージ・engine を変えたら `npm run verify`**（本編 100 面と むげん 101〜130 をソルバーで検算）。
- `src/ui/shared/` は shared-ui の生成物。直接直さない（`node shared-ui/sync.mjs`）。

## ファイルの地図

| ファイル | 役割 |
|---|---|
| `src/engine/` | ルール・ソルバー・難易度（analyzeLevel）・品質監査・生成器。**React を import しない** |
| `src/levels/levels.ts` | 本編 100 面（手筋順に手で作った面。parMoves・difficulty はソルバーの値） |
| `src/levels/endless.ts` | 101 面以降。番号から決定的に作る生成器（旧「むげん」） |
| `src/core/stages.ts` | ステージ番号 → 盤面 |
| `src/core/stageClient.ts` / `stageWorker.ts` | 101 面以降を Worker で生成・先読み（にゃんどくの puzzleClient と同じ役割） |
| `src/core/game.ts` | プレイ中の状態（スワイプ・戻す・やり直し・ヒント） |
| `src/ui/Board.tsx` | 盤面（SVG）。ヘビは輪郭 → 本体の 2 回描き、道すじに沿って体節を動かす |
| `src/ui/art.ts` | 絵の置き場所（`public/art/`） |
| `src/App.tsx` `Home.tsx` `Sheets.tsx` `Cat.tsx` | にゃんどくの写し（文言と絵だけ差し替え） |
| `scripts/verify-levels.mjs` | 全ステージの検算 |
| `scripts/slice-art.mjs` | ChatGPT の素材シート（`assets-src/`）を切り出す |
| `scripts/make-app-icons.mjs` | アイコン・スプラッシュ（`npm run icons`） |

## ルールの要点（engine）

- 頭は盤外・岩・他のヘビ・自分の体（尻尾は抜けるので数えない）・閉じた扉の手前で止まる。砂に乗るとそこで止まる。
- 真後ろ（体の次の節の向き）へは動けない。
- 扉はスイッチにヘビが乗っている間だけ開く。開閉は頭が 1 マス進むたびに判定し直す。
- 穴に入ると相方から出て同じ向きに進む（出口が塞がっていれば入口で止まる）。回り続ける手は無効。

## にゃんどくと違う点

- ステージ: 1〜100 は手作りの固定面、101〜は生成（にゃんどくは 1 面目から生成）。生成は 0.01〜1.5 秒なので Worker と先読みで隠す。保存（localStorage の盤面キャッシュ）はしない（番号から同じ面が作れるため）。
- 操作: タップ・なぞり塗りではなくスワイプ（ヘビのどこを触ってもよい）。2 行目は 光るマスの数／手数／難易度（★）。
- 難易度: 旧版の analyzeLevel の★1〜5 をそのまま肉球に出す。
- クリア画面: 手数と「最短」を出す。進み具合は「へび段」（にゃんどくの「ねこ段」と同じ 10 面ごと）。
- 旧版にあった ステージエディタ・マイステージ・ワールド（章）表示は無い。
- 効果音・BGM はにゃんどくの素材と鳴らし方（覆ったときは cat、滑るだけのときは cross の音）。

## iOS 化

にゃんどくと同じ手順（Vault の `Knowledge/ios-app-store-release-guide.md`、`store/SUBMIT.md`）。
Bundle ID `com.masatomasa.snakepuzzle`、Codemagic の連携名 `snake-puzzle-asc`、環境変数グループ `snake_puzzle_secrets`。
