# カルガモパズル

カルガモの行列をスワイプして滑らせ、光るマスをすべてカルガモの行列で覆うパズル。

- 遊ぶ: https://masato-masa.github.io/snake-puzzle/
- 構成: Vite + React 19 + TypeScript、iPhone アプリは Capacitor（にゃんどくと同じ）
- ステージ: 1〜100 は手作り、101〜は番号から自動生成

```bash
npm install
npm run dev        # http://localhost:5320/snake-puzzle/?mute
npm run verify     # 全ステージをソルバーで検算
npm run build && npm run deploy   # GitHub Pages へ
```

開発の決まりと「にゃんどくと違う点」は `CLAUDE.md`。
