// 試作の決まりを確かめる、中身の部分。ファイルを読む所は check-labs.mjs。
// ここは値を受けて結果を返すだけにして、検査を書けるようにしてある。

import { SEGMENT } from "./lib.mjs";

const MODES = ["replace", "wrap"];

/** new-lab が入れる仮の文(「(ねらいを 1 行で)」など)のままか */
export function isPlaceholder(text) {
  return /^[((].*を 1 行で[))]$/.test(text.trim());
}

/** NOTES.md が、new-lab の雛形のまま(どの項目も空)か */
export function isBlankNotes(text) {
  const items = text.split("\n").filter((line) => line.startsWith("- "));
  return items.length > 0 && items.every((line) => /[::]\s*$/.test(line));
}

function checkVariants(raw, errors) {
  if (!Array.isArray(raw)) {
    errors.push("variants は配列で書いてください");
    return;
  }
  if (raw.length < 2) {
    errors.push("variants は 2 つ以上を並べてください(1 つなら、書かなくて構いません)");
  }
  const seen = new Set();
  for (const item of raw) {
    const name = typeof item === "string" ? item : item?.name;
    if (typeof name !== "string" || !SEGMENT.test(name)) {
      errors.push(
        `variants の名前は、小文字の英数字とハイフンで書いてください: ${JSON.stringify(name)}`,
      );
      continue;
    }
    if (seen.has(name)) errors.push(`variants の名前が重なっています: ${name}`);
    seen.add(name);
    if (typeof item === "object" && typeof item.aim === "string" && isPlaceholder(item.aim)) {
      errors.push(`variants の ${name} の aim が、仮の文のままです`);
    }
  }
}

/**
 * 試作 1 つを確かめる。
 * errors は CI を止める物、warnings は知らせるだけの物。
 */
export function checkLab({ user, dir, hasIndex, metaText, notesText }) {
  const errors = [];
  const warnings = [];

  if (!SEGMENT.test(user) || !SEGMENT.test(dir)) {
    errors.push("フォルダの名前は、小文字の英数字とハイフンで書いてください");
  }
  if (!hasIndex) errors.push("index.ts がありません");

  if (metaText === null) {
    errors.push("meta.json がありません(kind と aim を書いてください)");
    return { errors, warnings };
  }

  let meta;
  try {
    meta = JSON.parse(metaText);
  } catch (error) {
    errors.push(`meta.json を読めません: ${error.message}`);
    return { errors, warnings };
  }
  if (meta === null || typeof meta !== "object" || Array.isArray(meta)) {
    errors.push("meta.json は { } の形で書いてください");
    return { errors, warnings };
  }

  if (typeof meta.kind !== "string" || !SEGMENT.test(meta.kind)) {
    errors.push("meta.json の kind を、小文字の英数字とハイフンで書いてください");
  } else if (dir !== meta.kind && !dir.startsWith(`${meta.kind}-`)) {
    warnings.push(`フォルダの名前が、種類(${meta.kind})で始まっていません`);
  }

  if (typeof meta.aim !== "string" || meta.aim.trim() === "") {
    errors.push("meta.json の aim(ねらいを 1 行で)を書いてください");
  } else if (isPlaceholder(meta.aim)) {
    errors.push("meta.json の aim が、仮の文のままです");
  }

  if (meta.author !== undefined && meta.author !== user) {
    errors.push(`meta.json の author(${meta.author})が、フォルダの持ち主(${user})と違います`);
  }
  if (meta.mode !== undefined && !MODES.includes(meta.mode)) {
    errors.push(`meta.json の mode は ${MODES.join(" か ")} で書いてください`);
  }
  for (const name of ["replaces", "sample"]) {
    if (meta[name] !== undefined && typeof meta[name] !== "string") {
      errors.push(`meta.json の ${name} は文字で書いてください`);
    }
  }
  if (meta.variants !== undefined) checkVariants(meta.variants, errors);

  if (typeof notesText === "string" && isBlankNotes(notesText)) {
    warnings.push("NOTES.md が雛形のままです(書くか、消してください。任意の物です)");
  }

  return { errors, warnings };
}

/**
 * プルリクエストが、出した人のフォルダの外の試作を触っていないか。
 *
 * 確認環境や道具の作業(chore/、core/ のブランチ)は、全員の試作をまとめて直すことがあるので、
 * 知らせるだけにする。それ以外(試作のプルリクエスト)では止める。
 */
export function checkOwnership({ author, branch, changedFiles }) {
  const errors = [];
  const warnings = [];
  if (!author) return { errors, warnings };

  const others = new Map();
  for (const file of changedFiles) {
    const match = /^packages\/labs\/src\/([^/]+)\/.+/.exec(file);
    if (!match || match[1] === author) continue;
    others.set(match[1], (others.get(match[1]) ?? 0) + 1);
  }
  if (others.size === 0) return { errors, warnings };

  const list = [...others].map(([user, count]) => `${user}(${count} 件)`).join("、");
  if (/^(chore|core)\//.test(branch ?? "")) {
    warnings.push(`他の人の試作を触っています: ${list}。プルリクエストで一声かけてください`);
  } else {
    errors.push(
      `他の人の試作を触っています: ${list}。試作のプルリクエストでは、自分のフォルダ(packages/labs/src/${author}/)の中だけを触ります`,
    );
  }
  return { errors, warnings };
}
