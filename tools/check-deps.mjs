// 依存の向きを確かめる。
//
//   apps → core / labs
//   labs → core
//   core → (どこも読まない)
//
// core が labs を読むと、試作を消したり直したりするたびに、採用した部品が壊れる。
// 決まりを文書に書くだけだと忘れるので、ここで機械に見させる。

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { ROOT } from "./lib.mjs";

const RULES = [
  { from: "packages/core", mustNotReach: ["packages/labs", "apps"] },
  { from: "packages/labs", mustNotReach: ["apps"] },
];

const PACKAGE_DIRS = {
  "@ninja-ui/core": "packages/core",
  "@ninja-ui/labs": "packages/labs",
  "@ninja-ui/playground": "apps/playground",
  "@ninja-ui/site": "apps/site",
};

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (/\.(ts|tsx|js|mjs|css)$/.test(entry.name)) yield path;
  }
}

/** import / export from / import() / CSS の @import が指す先を拾う。 */
function specifiers(source) {
  const found = [];
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']/g,
    /@import\s+(?:url\()?["']([^"']+)["']/g,
    /import\.meta\.glob(?:<[^>]*>)?\(\s*["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) found.push(match[1]);
  }
  return found;
}

/** 指す先を、根元からの道に直す。外の npm パッケージは null。 */
function targetOf(file, specifier) {
  if (specifier.startsWith(".")) {
    return relative(ROOT, resolve(join(file, ".."), specifier));
  }
  for (const [name, dir] of Object.entries(PACKAGE_DIRS)) {
    if (specifier === name || specifier.startsWith(`${name}/`)) return dir;
  }
  return null;
}

const problems = [];

for (const rule of RULES) {
  for (const file of sourceFiles(join(ROOT, rule.from))) {
    for (const specifier of specifiers(readFileSync(file, "utf8"))) {
      const target = targetOf(file, specifier);
      if (!target) continue;
      const hit = rule.mustNotReach.find((dir) => target === dir || target.startsWith(`${dir}/`));
      if (hit) problems.push(`${relative(ROOT, file)} が ${hit} を読んでいます("${specifier}")`);
    }
  }
}

if (problems.length > 0) {
  console.error("\n  ✖ 依存の向きが逆です(core → labs → apps の順には読めません)\n");
  for (const problem of problems) console.error(`    ${problem}`);
  console.error("");
  process.exit(1);
}

console.log("  ✔ 依存の向きは正しいです(apps → labs → core)");
