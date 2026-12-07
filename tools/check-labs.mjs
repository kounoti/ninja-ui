// 試作の決まりを確かめる。
//
//   pnpm check:labs
//
//   - packages/labs/src/<ユーザー名>/<種類>-<案>/ に index.ts と meta.json がある
//   - meta.json に kind と aim が書いてある(雛形の仮の文のままではない)
//   - プルリクエストでは、出した人のフォルダの外の試作を触っていない(CI の時だけ)
//
// 決まりを文書に書くだけだと、人も AI も忘れる。ここで機械に見させる。

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { checkLab, checkOwnership } from "./check-labs-lib.mjs";
import { LABS_SRC, ROOT } from "./lib.mjs";

const inActions = Boolean(process.env.GITHUB_ACTIONS);
let errorCount = 0;
let warningCount = 0;

function report(kind, where, message) {
  if (kind === "error") errorCount++;
  else warningCount++;
  const mark = kind === "error" ? "✖" : "!";
  console.log(`  ${mark} ${where}: ${message}`);
  // GitHub の画面で、ファイルの横に出す
  if (inActions) console.log(`::${kind} file=${where}::${message}`);
}

function readOrNull(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

function dirs(path) {
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

let count = 0;
for (const user of dirs(LABS_SRC)) {
  for (const dir of dirs(join(LABS_SRC, user))) {
    count++;
    const labDir = join(LABS_SRC, user, dir);
    const where = relative(ROOT, labDir);
    const result = checkLab({
      user,
      dir,
      hasIndex: existsSync(join(labDir, "index.ts")),
      metaText: readOrNull(join(labDir, "meta.json")),
      notesText: readOrNull(join(labDir, "NOTES.md")),
    });
    for (const message of result.errors) report("error", where, message);
    for (const message of result.warnings) report("warning", where, message);
  }
}

// プルリクエストの時だけ、変えたファイルの持ち主を確かめる。
// CI では HEAD が「向き先に入れた結果」のコミットなので、1 つ目の親との差が、その PR の変更になる。
const author = process.env.LABS_PR_AUTHOR;
if (author) {
  const changedFiles = execFileSync("git", ["diff", "--name-only", "HEAD^1", "HEAD"], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const result = checkOwnership({ author, branch: process.env.LABS_PR_BRANCH, changedFiles });
  for (const message of result.errors) report("error", "packages/labs/src", message);
  for (const message of result.warnings) report("warning", "packages/labs/src", message);
}

if (errorCount > 0) {
  console.error(`\n  ✖ 試作の決まりに合わない所が ${errorCount} 件あります`);
  process.exit(1);
}
const note = warningCount > 0 ? `(知らせ ${warningCount} 件)` : "";
console.log(`  ✔ 試作 ${count} 個は、決まりに合っています${note}`);
