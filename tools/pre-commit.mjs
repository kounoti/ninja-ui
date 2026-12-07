// コミットの前に、コミットに入るファイルだけを Biome で確かめる。
//
//   直せる物(書式、import の並び)は直して、そのままコミットに入れる。
//   直せない物が残ったら、コミットを止める。
//
// 急ぐ時は `git commit --no-verify` で飛ばせる(CI が同じ事を確かめる)。

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib.mjs";

function gitList(args) {
  return execFileSync("git", [...args, "-z"], { cwd: ROOT, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
}

function biome(args, files) {
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "biome",
      "check",
      ...args,
      "--no-errors-on-unmatched",
      "--files-ignore-unknown=true",
      ...files,
    ],
    { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" },
  );
  return result.status ?? 1;
}

const staged = gitList(["diff", "--cached", "--name-only", "--diff-filter=ACMR"]).filter((file) =>
  existsSync(join(ROOT, file)),
);
if (staged.length === 0) process.exit(0);

if (!existsSync(join(ROOT, "node_modules"))) {
  console.error("  ✖ 先に pnpm install を実行してください(コミットの前の確認に Biome を使います)");
  process.exit(1);
}

// 一部だけを add したファイルは、直して add し直すと、選ばなかった変更までコミットに入る。
// そういうファイルは直さず、確かめるだけにする。
const unstaged = new Set(gitList(["diff", "--name-only"]));
const whole = staged.filter((file) => !unstaged.has(file));
const partial = staged.filter((file) => unstaged.has(file));

let failed = false;

if (whole.length > 0) {
  if (biome(["--write"], whole) !== 0) failed = true;
  // 直した物を、コミットに入れ直す
  execFileSync("git", ["add", "--", ...whole], { cwd: ROOT });
}

if (partial.length > 0 && biome([], partial) !== 0) {
  failed = true;
  console.error("\n  ! 次のファイルは一部だけを add しているので、自動では直していません:");
  for (const file of partial) console.error(`      ${file}`);
  console.error("    pnpm format で直してから、add し直してください。");
}

if (failed) {
  console.error(
    "\n  ✖ 直せない所が残っています。上の内容を直してから、もう一度コミットしてください。",
  );
  process.exit(1);
}
