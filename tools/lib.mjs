// tools の中で共通に使う小さな道具。

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** リポジトリの根元。このファイルの場所から決めるので、どこで実行しても同じ。 */
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const LABS_SRC = join(ROOT, "packages/labs/src");
export const CORE_SRC = join(ROOT, "packages/core/src");

/** フォルダ名とタグ名に使える形。小文字の英数字をハイフンでつなぐ。 */
export const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function readKinds() {
  return JSON.parse(readFileSync(join(ROOT, "packages/labs/kinds.json"), "utf8"));
}

/** `--user name` や `--dry-run` を取り出し、残りを positional として返す。 */
export function parseArgs(argv, { values = [], flags = [] } = {}) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (flags.includes(name)) {
      options[name] = true;
    } else if (values.includes(name)) {
      const value = argv[++i];
      if (value === undefined) fail(`--${name} には値が必要です`);
      options[name] = value;
    } else {
      fail(`知らない指定です: ${arg}`);
    }
  }
  return { positional, options };
}

/** git の user.name。GitHub のユーザー名と同じにしている人は、--user を省ける。 */
export function gitUserName() {
  try {
    return execFileSync("git", ["config", "user.name"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

/** `button` → `Button`、`menu-shuriken` → `MenuShuriken` */
export function pascal(name) {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

export function fail(message) {
  console.error(`\n  ✖ ${message}\n`);
  process.exit(1);
}
