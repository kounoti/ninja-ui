// コミットの前の確認(.githooks/)を、git に教える。pnpm install の時に自動で動く。
//
// 道具を足さずに済むよう、git の core.hooksPath を使う。設定はこのリポジトリの中だけに入る。

import { execFileSync } from "node:child_process";
import { ROOT } from "./lib.mjs";

const HOOKS_DIR = ".githooks";

function git(args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

// CI では要らない。git の外(配られた物を入れた時など)でも何もしない
if (process.env.CI) process.exit(0);
try {
  git(["rev-parse", "--git-dir"]);
} catch {
  process.exit(0);
}

let current = "";
try {
  current = git(["config", "--local", "--get", "core.hooksPath"]);
} catch {
  // 未設定
}

if (current === HOOKS_DIR) process.exit(0);
if (current) {
  // 自分で別の場所を設定している人の物は、上書きしない
  console.log(`  ! core.hooksPath が「${current}」になっているので、そのままにしました。`);
  console.log(`    コミットの前の確認を使う時: git config core.hooksPath ${HOOKS_DIR}`);
  process.exit(0);
}

git(["config", "--local", "core.hooksPath", HOOKS_DIR]);
console.log(`  ✔ コミットの前の確認を入れました(${HOOKS_DIR}/pre-commit)`);
