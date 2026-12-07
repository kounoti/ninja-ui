// 試作のひな形を作る。
//
//   pnpm new:lab <種類> [案の名前] [--user <GitHub のユーザー名>] [--variants <名前,名前,…>]
//
//   例) pnpm new:lab button kemuri
//       → packages/labs/src/<自分>/button-kemuri/ ができ、確認環境に自動で並ぶ
//
//       pnpm new:lab button wood --variants block,carved,endgrain
//       → 見た目違い(variant 属性)を 3 つ持つ 1 つの部品として作る。先頭が既定

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  fail,
  gitUserName,
  LABS_SRC,
  parseArgs,
  pascal,
  ROOT,
  readKinds,
  SEGMENT,
} from "./lib.mjs";

const { positional, options } = parseArgs(process.argv.slice(2), { values: ["user", "variants"] });
const [kind, slug] = positional;

if (!kind) {
  const list = readKinds()
    .map((k) => `    ${k.kind.padEnd(10)} ${k.label}`)
    .join("\n");
  fail(
    `使い方: pnpm new:lab <種類> [案の名前] [--user <GitHub のユーザー名>] [--variants <名前,名前,…>]\n\n  種類の目録:\n${list}`,
  );
}

const user = options.user ?? gitUserName();
if (!SEGMENT.test(user)) {
  fail(
    `ユーザー名「${user}」はフォルダ名に使えません。--user <GitHub のユーザー名> を付けてください(小文字の英数字とハイフン)`,
  );
}
for (const [label, value] of [
  ["種類", kind],
  ["案の名前", slug],
]) {
  if (value !== undefined && !SEGMENT.test(value)) {
    fail(`${label}「${value}」は使えません。小文字の英数字とハイフンで書いてください`);
  }
}

// 見た目違い。処理は同じで、見た目だけが違う物を 1 つの部品にまとめる
const variants = options.variants ? options.variants.split(",").map((v) => v.trim()) : [];
for (const name of variants) {
  if (!SEGMENT.test(name)) {
    fail(`見た目の名前「${name}」は使えません。小文字の英数字とハイフンで書いてください`);
  }
}
if (variants.length === 1 || new Set(variants).size !== variants.length) {
  fail("--variants には、重ならない名前を 2 つ以上、カンマで区切って書いてください");
}

const info = readKinds().find((k) => k.kind === kind);
if (!info) {
  console.warn(
    `  ! 「${kind}」は種類の目録(packages/labs/kinds.json)にありません。そのまま作ります。`,
  );
}

const dirName = slug ? `${kind}-${slug}` : kind;
const dir = join(LABS_SRC, user, dirName);
if (existsSync(dir)) fail(`すでにあります: ${relative(ROOT, dir)}`);

const className = `${pascal(dirName)}`;

const meta = {
  author: user,
  kind,
  aim: "(ねらいを 1 行で)",
  ...(info?.replaces ? { replaces: info.replaces } : {}),
  ...(info?.mode ? { mode: info.mode } : {}),
  ...(variants.length > 0
    ? { variants: variants.map((name) => ({ name, aim: "(この見た目のねらいを 1 行で)" })) }
    : {}),
};

// 既定(先頭)以外の見た目の、CSS の置き場
const variantCss = variants
  .slice(1)
  .map((name) => `  :host([variant="${name}"]) .body {\n    /* ${name} の見た目 */\n  }\n`)
  .join("");
const variantNote =
  variants.length > 0
    ? ` *\n * 見た目違い(variant 属性): ${variants.join("、")}。先頭が既定です。\n * 処理は同じで、見た目だけが違う物をここにまとめます。処理も違う時は、別の案にしてください。\n`
    : "";

const indexTs = `/**
 * ${info?.label ?? kind}の試作「${dirName}」。
 *
 * 作り方は自由です。この中身は書き換えて構いません。
 * 約束は 1 つだけ: カスタム要素のクラスを export default すること。
 * タグの名前はフォルダから自動で決まります(labs-${user}-${dirName})。
${variantNote} */

const template = document.createElement("template");
template.innerHTML = \`
<style>
  :host {
    display: inline-block;
  }
  :host([hidden]) {
    display: none;
  }
  .body {
    transition: scale 120ms ease-out;
  }
  .body:active {
    scale: 0.96;
  }
${variantCss}  @media (prefers-reduced-motion: reduce) {
    .body {
      transition: none;
    }
  }
</style>
<div class="body" part="body"><slot></slot></div>
\`;

export default class ${className} extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).append(template.content.cloneNode(true));
  }
}
`;

const notes = `# ${dirName}

- ねらい:
- 試したこと:
- 触ってみてどうだったか:
- 伊賀・忍者とのつながり(あれば):
`;

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "index.ts"), indexTs);
writeFileSync(join(dir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
writeFileSync(join(dir, "NOTES.md"), notes);

console.log(`
  ✔ 作りました: ${relative(ROOT, dir)}/
      index.ts   部品の本体
      meta.json  種類とねらい(aim を書き換えてください)
      NOTES.md   考えたことのメモ(任意)

  pnpm dev で確認環境を開くと、「触り比べ」に並びます。
  ブランチの名前の目安: labs/${user}/${dirName}
`);
