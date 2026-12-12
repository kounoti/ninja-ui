# AGENTS.md

AI のコーディング支援(Claude Code、Codex、GitHub Copilot など)が、このリポジトリで作業する時の決まりです。
人が読む入口は [README.md](./README.md) と [CONTRIBUTING.md](./CONTRIBUTING.md)。

## これは何か

Ninja UI は、触って楽しい、からくりの UI 部品集です。いまあるサイトの 1〜3 か所に足す
フックとして作ります。コンセプトは [docs/concept.md](./docs/concept.md)。

## 守ること

- **公開しているリポジトリです。** 他人の絵・音・文章・フォント、実在のサイトの中身、
  秘密の情報(トークン、公開していない URL や資料)を入れない。
- **コミットと push は、人に言われた時だけ。** コミットの作者は GitHub の非公開用アドレスにする。
- **ブランチ:** 作業は `develop` から切り、`develop` に向ける。`develop` にも `main` にも直接は push できない。
  `main` に向けたプルリクエストは作らない(`main` に入れるのは持ち主だけ)。
- **プルリクエスト:** 本文は [.github/pull_request_template.md](./.github/pull_request_template.md) の
  見出しをそのまま使い、消さずに埋める。「確かめたこと」のチェックは、実際に確かめた物だけに付ける。
- **依存の向き:** apps → labs → core。core は labs を読まない(`pnpm check:deps` が確かめる)。
- **一覧や登録のファイルを手で書かない。** 試作は `import.meta.glob` がフォルダから拾う。
- **labs では、頼んだ人のフォルダ(`packages/labs/src/<ユーザー名>/`)の中だけを触る。**
  他の人のフォルダは、頼まれない限り読むだけにする(触ると `pnpm check:labs` が知らせを出す)。
  `meta.json` の `aim` と `NOTES.md` を、雛形のまま残さない。
- **動きの候補を出すのは AI、残す 1 つを選ぶのは人。** 「これが一番良い」と決めて 1 案だけ
  出さず、違う方向の案を複数出して、人が触り比べられるようにする。

## 場所ごとの決まり

| 場所              | 決まり                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| `packages/labs`   | 作り方は自由。`index.ts` がカスタム要素のクラスを `export default` する。`meta.json` に `kind` と `aim` |
| `packages/core`   | [docs/component-checklist.md](./docs/component-checklist.md) を満たす。検査を書く。`promote` で入れる   |
| `apps/playground` | 載せ替えの規則を画面の側に書かない。各案の `meta.json` と `kinds.json` が正                             |
| `fixtures`        | 架空の内容だけ。実在の施設の名前や写真を使わない                                                        |

## コマンド

```bash
pnpm dev            # 確認環境
pnpm new:lab <種類> [案の名前] [--user <ユーザー名>]
pnpm promote <ユーザー名>/<案のフォルダ> [--dry-run]
pnpm check          # lint + 型 + 検査 + 依存の向き + 試作の決まり
pnpm format         # 書式をそろえる
```

## 部品を書く時の注意

- 書く前に [docs/pitfalls.md](./docs/pitfalls.md) を読む。型も検査も通るのに画面でだけ壊れる所を、
  実際に踏んだ順にまとめてある。新しく踏んだら、そこに足す。
- タグの名前は自分で登録しない(labs はフォルダから `labs-<ユーザー名>-<フォルダ>`、
  core は `ninja-<種類>`)。
- `prefers-reduced-motion` で動きを止めても、使えること。core では必須、labs では任意。
- 画面で確かめずに「できた」と言わない。動きの部品は、型と検査が通っても楽しいとは限らない。
  `pnpm dev` で開き、PC の幅とスマホの幅の両方で触る。
- TypeScript 7、Vite 8、Lit 3、Biome 2 を使っている。書く前に、入っている版の文書を確かめる。
