# 構成

## 全体

```
ninja-ui/
├─ packages/
│  ├─ core/                 採用した部品(安定)
│  │  └─ src/
│  │     ├─ components/<種類>/   ninja-<種類>.ts、README、検査
│  │     ├─ shared/              色、動き、a11y の小さな道具(参考。強制しない)
│  │     └─ index.ts             入口。promote が 1 行ずつ足す
│  ├─ labs/                 試作
│  │  ├─ kinds.json              種類の目録(ボタン、メニュー、ダイアログ…)
│  │  ├─ registry/               フォルダから一覧を自動で組む仕組み
│  │  └─ src/<ユーザー名>/<種類>-<案>/   index.ts、meta.json、NOTES.md
│  └─ wordpress/            WordPress のブロックのプラグイン(これから)
├─ apps/
│  ├─ playground/           確認環境(ビフォー/アフター、触り比べ)
│  └─ site/                 デモサイトの入口(仮の版)
├─ fixtures/before-site/    ビフォーに使う、架空の観光サイト
├─ tools/                   new-lab、promote、check-deps、check-labs
└─ docs/
```

## 2 つの層に分けた理由

|            | labs                           | core                           |
| ---------- | ------------------------------ | ------------------------------ |
| 役目       | 発散。案をたくさん出す         | 収束。選んだ物を磨いて提供する |
| 並べ方     | 人ごと(`<ユーザー名>/`)        | 機能ごと(`components/<種類>/`) |
| 同じ種類   | 何個あってもよい               | 1 つだけ                       |
| 決まり     | 3 つだけ                       | チェックリストを満たす         |
| タグの名前 | `labs-<ユーザー名>-<フォルダ>` | `ninja-<種類>`                 |

同じボタンを 3 人がそれぞれ作る前提なので、試作は人ごとに分けます。フォルダが分かれていれば、
同時に作業してもぶつかりません。採用した物は、使う人が探しやすいよう機能ごとに並べます。

## 依存の向き

```
apps ──→ labs ──→ core
  └──────────────→ core
```

core は labs を読みません。試作を消したり直したりしても、採用した部品が壊れないようにするためです。
`pnpm check:deps`(`tools/check-deps.mjs`)が確かめます。

## ぶつかりを避ける仕組み

| ぶつかりやすい所        | どう避けているか                                                           |
| ----------------------- | -------------------------------------------------------------------------- |
| 試作の一覧              | 手で書かない。`import.meta.glob("../src/*/*/index.ts")` がフォルダから拾う |
| タグの登録              | 手で書かない。フォルダの名前からタグが決まり、確認環境が登録する           |
| 載せ替えの表            | 画面の側に持たない。各案の `meta.json` の `replaces` と `mode` が規則      |
| core の入口(`index.ts`) | `promote` が末尾に 1 行足すだけ。並べ替えない                              |
| だれがどこを見るか      | `.github/CODEOWNERS`(labs は各自、core は 3 人)                            |

## 部品の形

- **基本は、自立したカスタム要素。** `<ninja-button>予約する</ninja-button>` のように、それだけで動く。
- **移動のリンクだけは例外。** 素の `<a>` を中に書く(`<ninja-menu><ul><li><a href="…">`)。
  スクリプトが動かなくてもリンクとして働き、検索にも伝わるため。
- 見た目は Shadow DOM の中に閉じ、外から変えられる所は CSS のカスタムプロパティと `part` で開ける。

## 確認環境(apps/playground)

`pnpm dev` で立ち上がります。

| タブ     | 中身                                                   |
| -------- | ------------------------------------------------------ |
| ビフォー | `fixtures/before-site/index.html` をそのまま iframe で |
| アフター | 同じ HTML を取ってきて、選んだ案に載せ替えて描く       |
| 並べる   | ビフォーとアフターを左右に                             |
| 触り比べ | 1 つの種類の全案を、同じ中身で並べる                   |

アフターの中で起きること(`src/frame.ts`):

1. ビフォーの HTML を `fetch` し、`DOMParser` で読む
2. 相対の URL を絶対の道に直し、ページ自身のスクリプトを作り直して動かす
3. 選ばれた案を `customElements.define` で登録する
4. `applySwap`(`src/swap.ts`)が、`replaces` のセレクタに合う要素を載せ替える
   - `replace`: 元の要素を置き換え、属性と中身を引き継ぐ(既定)
   - `wrap`: 元の要素を残し、外側を包む

状態は URL に載ります。

```
?view=after&w=phone&pick=button:kounoti/button-shizumu&pick=menu:-
```

`pick=<種類>:<ユーザー名>/<フォルダ>` がその種類に使う案、`pick=<種類>:-` は「元のまま」です。
見た目違い(variant)を選んだ時は、後ろに `@<見た目>` が付きます(`button:kounoti/button-shizumu@shu`)。

## これから足す物

| 物                   | 中身                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `packages/wordpress` | 動的なブロック(`@wordpress/scripts`、`block.json`)。`wp-env` と Playground で確かめる                               |
| `apps/site` の続き   | 部品の一覧、由来、ビフォー/アフターのページ(Astro の予定)。入口は出来ている([site-entrance.md](./site-entrance.md)) |
| 配布                 | core のビルド(ESM と、`<script>` 1 行で使える 1 枚)、Changesets、size-limit                                         |
| 検査                 | Playwright と axe-core で、実際のブラウザでの動きと a11y                                                            |
