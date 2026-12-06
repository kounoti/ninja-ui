# 作る人へ

## はじめに 1 回だけ

```bash
pnpm install
```

このリポジトリは公開する予定です。コミットに会社のメールアドレスが入らないよう、
GitHub の非公開用アドレスを、**このリポジトリだけ**に設定してください
(アドレスは GitHub の Settings → Emails に出ています)。

```bash
git config user.name "<GitHub のユーザー名>"
```

```bash
git config user.email "<数字>+<GitHub のユーザー名>@users.noreply.github.com"
```

`user.name` を GitHub のユーザー名にしておくと、`pnpm new:lab` が自分のフォルダを自動で選びます。

## 試作する(labs)

```bash
pnpm new:lab <種類> [案の名前]
```

```bash
pnpm dev
```

種類の目録は `packages/labs/kinds.json` にあります(ボタン、ハンバーガーメニュー、ダイアログ、
カルーセル、フォーム、アコーディオン、タブ、カード、トースト、ツールチップ、読み込み表示)。
目録に無い種類も、そのまま作れます。

決まりは 3 つだけです。

1. **自分のユーザー名のフォルダの中だけを触る**(`packages/labs/src/<自分>/`)
2. **`meta.json` に、種類(`kind`)とねらい(`aim`)を書く**
3. **他人の絵・音・文章を入れない**(フォント、写真、効果音、実在のサイトの文面も)

作り方は自由です。Lit でも、素の JavaScript でも、CSS が中心でも構いません。
検査も、共通の色や動きの利用も、labs では求めません。
同じ種類を複数の人が作って構いません。むしろ歓迎です(触り比べるために並べます)。

くわしくは [packages/labs/README.md](./packages/labs/README.md)。

## ブランチとプルリクエスト

ふだんの開発は、すべて `develop` に集めます。`main` には直接入れません。

| ブランチ  | 役割                                 | 入れる人                          |
| --------- | ------------------------------------ | --------------------------------- |
| `develop` | 開発の集まる所。GitHub の既定        | 3 人(下の表の決まりで)            |
| `main`    | 区切りの良い所まで進んだ、安定した版 | 持ち主(@kounoti)が `develop` から |

作業のブランチは `develop` から切り、プルリクエストは `develop` に向けて出します
(既定が `develop` なので、何も選ばなければそうなります)。

| 作業                 | ブランチの名前                  | 見る人                   |
| -------------------- | ------------------------------- | ------------------------ |
| 試作                 | `labs/<ユーザー名>/<種類>-<案>` | 自分(すぐ取り込んでよい) |
| 採用、core の変更    | `core/<種類>`                   | 3 人のうち 1 人以上      |
| 確認環境、道具、文書 | `chore/<中身>`                  | 1 人以上                 |

```bash
git switch develop
```

```bash
git pull
```

```bash
git switch -c labs/<ユーザー名>/<種類>-<案>
```

- 試作は小さく、こまめに取り込みます。自分のフォルダの中だけなら、他の人とぶつかりません。
- `packages/core`、`apps`、`tools`、根元の設定を変える時は、プルリクエストで一声かけます。
- 取り込む前に `pnpm check` を通します。
- `main` に向けたプルリクエストや push はしません。`develop` がある程度たまったら、
  持ち主が `main` にまとめて入れます。`main` を直したい時は、`develop` を直します。

理由は [docs/decisions/0004-develop-and-main.md](./docs/decisions/0004-develop-and-main.md)。

## 採用する(core)

触り比べて残す物が決まったら:

```bash
pnpm promote <ユーザー名>/<案のフォルダ> --dry-run
```

中身を見て良ければ、`--dry-run` を外して実行します。そのあと
[docs/component-checklist.md](./docs/component-checklist.md) を確かめながら磨きます。

進め方の全体は [docs/workflow.md](./docs/workflow.md)。

## AI と作る時

動きの候補を AI に作らせるのは歓迎です。**残す 1 つは、人が触って選びます。**
AI に読ませる決まりは [AGENTS.md](./AGENTS.md) にまとめてあります。
