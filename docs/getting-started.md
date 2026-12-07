# はじめかた

リポジトリを手元に持ってきて、確認環境を立ち上げ、最初の試作を作るまでの手引きです。

## 1. 用意する物

| 物      | 版         | 確かめ方        |
| ------- | ---------- | --------------- |
| Node.js | 22 以上    | `node -v`       |
| pnpm    | 11         | `pnpm -v`       |
| Git     | 新しめの物 | `git --version` |

Node の版は `.nvmrc` に書いてあります。nvm を使っている人は、リポジトリの中で次を実行します。

```bash
nvm use
```

pnpm が入っていない時は、Node に付いている corepack で入れられます
(版は `package.json` の `packageManager` に合わせて選ばれます)。

```bash
corepack enable
```

## 2. 手元に持ってくる

リポジトリは非公開です。先に、持ち主から GitHub で招待を受けてください。

```bash
git clone https://github.com/kounoti/ninja-ui.git
```

```bash
cd ninja-ui
```

```bash
pnpm install
```

## 3. 自分の名前を設定する(はじめに 1 回だけ)

このリポジトリは、いずれ公開する予定です。コミットに会社や個人のメールアドレスが残らないよう、
GitHub の非公開用アドレスを **このリポジトリだけ** に設定します。
アドレスは GitHub の Settings → Emails に出ています。

```bash
git config user.name "<GitHub のユーザー名>"
```

```bash
git config user.email "<数字>+<GitHub のユーザー名>@users.noreply.github.com"
```

`--global` は付けません。付けなければ、他のリポジトリの設定は変わりません。
`user.name` を GitHub のユーザー名にしておくと、ひな形のコマンドが自分のフォルダを自動で選びます。

## 4. 立ち上げる

```bash
pnpm dev
```

ターミナルに出た URL(ふつうは <http://localhost:5173>)をブラウザで開きます。
止める時は、ターミナルで `Ctrl + C` を押します。

### 画面の見方

上の段のタブで、見方を切り替えます。
動画つきのくわしい説明は [playground.md](./playground.md) にあります。

| タブ     | 見える物                                          |
| -------- | ------------------------------------------------- |
| ビフォー | 元のページ(架空の観光サイト「忍びの里 かげろう」) |
| アフター | 選んだ部品を Ninja UI に載せ替えたページ          |
| 並べる   | ビフォーとアフターを左右に                        |
| 触り比べ | 同じ種類の案(たとえばボタンの全案)を並べて触る    |

- **幅:** 右上の「全幅 / PC / タブレット / スマホ」で、表示の幅を切り替えます(1280 / 768 / 390)。
- **案の選択:** 2 段目で、種類ごとに「どの案を載せるか」を選びます。「元のまま」にすると、その部品は載せ替えません。
- **URL:** いまの状態は URL に載ります。URL を送れば、相手も同じ画面を開けます。

```
http://localhost:5173/?view=after&w=phone
http://localhost:5173/?view=compare&kind=button
```

### スマホの実機で触る

PC とスマホを同じ Wi-Fi につなぎ、次で立ち上げます。

```bash
pnpm dev:lan
```

ターミナルに出る `Network:` の URL(`http://192.168.x.x:5173` のような形)を、スマホで開きます。

## 5. 最初の試作を作る

```bash
pnpm new:lab button kemuri
```

`packages/labs/src/<自分のユーザー名>/button-kemuri/` に、次の 3 つができます。

| ファイル    | 中身                                         |
| ----------- | -------------------------------------------- |
| `index.ts`  | 部品の本体。中身は自由に書き換えてよい       |
| `meta.json` | 種類とねらい。`aim` を自分の言葉に書き換える |
| `NOTES.md`  | 考えたことのメモ(任意)                       |

確認環境を開いたままなら、保存するたびに画面が更新されます。
「触り比べ」のタブで種類を選ぶと、自分の案が並びます。

種類の一覧は、引数なしで実行すると出ます。

```bash
pnpm new:lab
```

別の人の名前で作る時や、`user.name` が GitHub のユーザー名と違う時は、名前を付けます。

```bash
pnpm new:lab dialog kemuri --user ukapmihs
```

### ビフォーのページに載せる

`meta.json` の `replaces` に、載せ替えたい部品の CSS セレクタを書きます
(ひな形が、種類に合わせて最初から入れています)。

```json
{
  "author": "kounoti",
  "kind": "button",
  "aim": "押している間は面が沈み、離すと少し跳ねて戻る",
  "replaces": "button.send"
}
```

「アフター」のタブの 2 段目で自分の案を選ぶと、その部品だけが載せ替わります。
ビフォーのページにどんな部品があるかは、[fixtures/README.md](../fixtures/README.md) を見てください。

## 6. 取り込む前に確かめる

```bash
pnpm check
```

lint、型、検査、依存の向きをまとめて確かめます。書式の崩れは、次で自動で直せます。

```bash
pnpm format
```

作業は `develop` から切ったブランチで行い、`develop` に向けて出します(`main` には直接入れません)。
ブランチの名前と、プルリクエストの出し方は [CONTRIBUTING.md](../CONTRIBUTING.md) にあります。

## コマンドの一覧

| コマンド                                   | すること                                     |
| ------------------------------------------ | -------------------------------------------- |
| `pnpm dev`                                 | 確認環境を立ち上げる                         |
| `pnpm dev:lan`                             | 同じネットワークのスマホから開けるようにする |
| `pnpm new:lab <種類> [案の名前]`           | 自分のフォルダに試作のひな形を作る           |
| `pnpm promote <ユーザー名>/<案のフォルダ>` | 試作を `core` に採用する                     |
| `pnpm check`                               | lint、型、検査、依存の向きをまとめて確かめる |
| `pnpm format`                              | 書式をそろえる                               |
| `pnpm test`                                | 検査だけを回す                               |
| `pnpm build`                               | 確認環境をビルドする                         |

## うまくいかない時

| 起きること                                   | 確かめること                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm install` が版の違いで止まる            | `node -v` が 22 以上か。`pnpm -v` が 11 か。違えば `nvm use` と `corepack enable`             |
| URL が `5173` ではない                       | 他の物が 5173 を使っていると、次の番号になります。ターミナルに出た URL を開いてください       |
| 作った案が「触り比べ」に出ない               | フォルダが `src/<ユーザー名>/<種類>-<案>/` の形か。名前は小文字の英数字とハイフンだけか       |
| 案は出るが、何も表示されない                 | `index.ts` が、カスタム要素のクラスを `export default` しているか。ブラウザのコンソールを見る |
| 「アフター」で載せ替わらない                 | `meta.json` の `replaces` のセレクタが、ビフォーのページの要素に合っているか                  |
| スマホから開けない                           | `pnpm dev:lan` で立ち上げたか。同じ Wi-Fi か。PC のファイアウォールが止めていないか           |
| `pnpm check` が書式で落ちる                  | `pnpm format` を実行してから、もう一度                                                        |
| `.github/workflows` を含む push が拒否される | gh の権限が足りません。`gh auth refresh -h github.com -s workflow` を実行してから push します |

## 次に読む物

| 文書                                                  | 中身                              |
| ----------------------------------------------------- | --------------------------------- |
| [playground.md](./playground.md)                      | 確認環境の使い方(動画つき)        |
| [pitfalls.md](./pitfalls.md)                          | 部品を書く時の落とし穴            |
| [concept.md](./concept.md)                            | 何のために作るのか                |
| [workflow.md](./workflow.md)                          | 発散から採用までの進め方          |
| [architecture.md](./architecture.md)                  | 構成と、載せ替えの仕組み          |
| [packages/labs/README.md](../packages/labs/README.md) | 試作の置き方と `meta.json` の項目 |
