// 試作を、採用した部品として core に入れる。
//
//   pnpm promote <ユーザー名>/<案のフォルダ> [--dry-run] [--force]
//
//   例) pnpm promote kounoti/button-shizumu
//       → packages/core/src/components/button/ に ninja-button.ts として入る
//
// 試作の側(labs)は消さない。どの案から生まれたかを後から辿れるようにするため。

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { CORE_SRC, fail, LABS_SRC, parseArgs, pascal, ROOT, readKinds, SEGMENT } from "./lib.mjs";
import { otherRelativeImports, sharedImports, useSharedBeside } from "./promote-lib.mjs";

const { positional, options } = parseArgs(process.argv.slice(2), {
  flags: ["dry-run", "force"],
});
const [key] = positional;
const dryRun = Boolean(options["dry-run"]);

if (key?.split("/").length !== 2) {
  fail("使い方: pnpm promote <ユーザー名>/<案のフォルダ> [--dry-run] [--force]");
}

const [user, dirName] = key.split("/");
// 名前はそのまま場所とタグ名になる。`..` などが混ざると、決めた場所の外を読み書きしてしまう
if (!SEGMENT.test(user) || !SEGMENT.test(dirName)) {
  fail(`名前は小文字の英数字とハイフンだけにしてください: ${key}`);
}
const labDir = join(LABS_SRC, user, dirName);
if (!existsSync(join(labDir, "index.ts"))) {
  fail(`見つかりません: ${relative(ROOT, labDir)}/index.ts`);
}

const metaPath = join(labDir, "meta.json");
const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
const kind = meta.kind ?? dirName.split("-")[0];
// meta.json は他の人の PR からも入る。種類は出力先のフォルダ名と、生成するコードに入るので確かめる
if (typeof kind !== "string" || !SEGMENT.test(kind)) {
  fail(`meta.json の kind は小文字の英数字とハイフンだけにしてください: ${JSON.stringify(kind)}`);
}
const label = readKinds().find((k) => k.kind === kind)?.label ?? kind;
const tag = `ninja-${kind}`;
const className = `Ninja${pascal(kind)}`;

const outDir = join(CORE_SRC, "components", kind);
const mainFile = join(outDir, `${tag}.ts`);
if (existsSync(mainFile) && !options.force) {
  fail(
    `${relative(ROOT, mainFile)} はすでにあります。1 つの種類に採用するのは 1 つです。入れ替えるなら --force を付けてください`,
  );
}

/** core の中では、自分自身をパッケージ名で読まない。相対の道に直す。 */
function rewriteImports(source) {
  return source
    .replaceAll(/(["'])@ninja-ui\/core\/shared\/([^"']+)\1/g, '"../../shared/$2"')
    .replaceAll(/(["'])@ninja-ui\/core\1/g, '"../../index"');
}

/** core に無い依存を使っていないか。あれば、人が判断できるように知らせる。 */
function outsideImports(source) {
  const found = new Set();
  for (const match of source.matchAll(/from\s+["']([^"'.][^"']*)["']/g)) {
    const name = match[1];
    if (name.startsWith("@ninja-ui/core")) continue;
    found.add(name.startsWith("@") ? name.split("/").slice(0, 2).join("/") : name.split("/")[0]);
  }
  return [...found];
}

const writes = [];
const warnings = [];
const outside = new Set();
/** 自分のフォルダの直下に置いた、案の間で共有するファイルの名前 */
const shared = new Set();

for (const file of readdirSync(labDir, { withFileTypes: true })) {
  if (file.isDirectory()) {
    warnings.push(
      `フォルダ ${file.name}/ は写していません。必要なら手で移してください(絵や音は権利を確かめてから)`,
    );
    continue;
  }
  if (file.name === "meta.json" || file.name === "NOTES.md") continue;

  const body = readFileSync(join(labDir, file.name), "utf8");
  const isCode = /\.(ts|js|mjs)$/.test(file.name);
  if (isCode) {
    for (const name of outsideImports(body)) outside.add(name);
    for (const name of sharedImports(body)) shared.add(name);
    for (const spec of otherRelativeImports(body)) {
      warnings.push(
        `${file.name} が、案のフォルダの外の ${spec} を読んでいます。写していないので、手で直してください`,
      );
    }
  }
  const outName = file.name === "index.ts" ? `${tag}.ts` : file.name;
  writes.push([join(outDir, outName), isCode ? rewriteImports(useSharedBeside(body)) : body]);
}

// 案の間で共有するファイルは、採用した部品の隣に写す。試作の側は、他の案も使うので動かさない
for (const name of shared) {
  const sharedPath = join(LABS_SRC, user, `${name}.ts`);
  if (!existsSync(sharedPath)) {
    warnings.push(
      `共有のファイル ${relative(ROOT, sharedPath)} が見つかりません。手で直してください`,
    );
    continue;
  }
  const body = readFileSync(sharedPath, "utf8");
  for (const outsideName of outsideImports(body)) outside.add(outsideName);
  if (/from\s+["']\.{1,2}\//.test(body)) {
    warnings.push(
      `${name}.ts が、さらに他のファイルを読んでいます。そちらは写していないので、手で移してください`,
    );
  }
  writes.push([join(outDir, `${name}.ts`), rewriteImports(body)]);
}

const corePkg = JSON.parse(readFileSync(join(ROOT, "packages/core/package.json"), "utf8"));
for (const name of outside) {
  if (!corePkg.dependencies?.[name]) {
    warnings.push(
      `core に ${name} が入っていません。使い続けるなら: pnpm --filter @ninja-ui/core add ${name}`,
    );
  }
}

writes.push([
  join(outDir, "index.ts"),
  `import ${className} from "./${tag}";

// 読み込むと <${tag}> が使えるようになる。2 回登録しない。
if (!customElements.get("${tag}")) customElements.define("${tag}", ${className});

export { ${className} };
`,
]);

const notesPath = join(labDir, "NOTES.md");
const notes = existsSync(notesPath) ? readFileSync(notesPath, "utf8").trim() : "";

// 見た目違い(variant)を持つ案は、使い方の表をあらかじめ書いておく
const variantList = (Array.isArray(meta.variants) ? meta.variants : [])
  .map((v) => (typeof v === "string" ? { name: v } : v))
  .filter((v) => typeof v?.name === "string");
const variantTable =
  variantList.length >= 2
    ? `\n### 見た目(\`variant\` 属性)\n\n| 値 | 見た目 |\n| --- | --- |\n${variantList
        .map((v, i) => `| \`${v.name}\`${i === 0 ? "(既定)" : ""} | ${v.aim ?? ""} |`)
        .join("\n")}\n`
    : "";

writes.push([
  join(outDir, "README.md"),
  `# ${label}(\`${tag}\`)

**状態: 採用。** 元の案は \`${key}\` です(\`packages/labs/src/${key}/\`)。

${meta.aim ? `> ${meta.aim}\n` : ""}
## 使い方

\`\`\`html
<${tag}>…</${tag}>
\`\`\`

(属性、出すイベント、差し替えられる色や形を書く)
${variantTable}
## 由来

(伊賀・忍者とのつながり。1〜3 行で)

## 仕込み帳

(何通り試して、なぜこれを残したか。触り比べで出た声)
${notes ? `\n### 試作の時のメモ\n\n${notes.replace(/^# .*\n+/, "")}\n` : ""}
## 磨く時に確かめること

[docs/component-checklist.md](../../../../../docs/component-checklist.md) を上から確かめます。
`,
]);

const indexPath = join(CORE_SRC, "index.ts");
const exportLine = `export * from "./components/${kind}";`;
const indexBody = readFileSync(indexPath, "utf8");
if (!indexBody.includes(exportLine)) {
  writes.push([indexPath, `${indexBody.trimEnd()}\n${exportLine}\n`]);
}

console.log(`\n  ${key} → <${tag}>${dryRun ? "  (--dry-run: 書き込みません)" : ""}\n`);
for (const [path, body] of writes) {
  console.log(`    ${dryRun ? "予定" : "書込"}  ${relative(ROOT, path)}`);
  if (!dryRun) {
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, body);
  }
}
for (const warning of warnings) console.warn(`\n  ! ${warning}`);

console.log(`
  次にやること:
    1. ${relative(ROOT, mainFile)} のクラスの名前を ${className} に整える(任意)
    2. README の「使い方」「由来」「仕込み帳」を書く
    3. docs/component-checklist.md を確かめ、検査(*.test.ts)を足す
    4. pnpm check
`);
