import { describe, expect, it } from "vitest";
import { checkLab, checkOwnership, isBlankNotes, isPlaceholder } from "./check-labs-lib.mjs";

const good = {
  user: "kounoti",
  dir: "button-shizumu",
  hasIndex: true,
  metaText: JSON.stringify({ author: "kounoti", kind: "button", aim: "押すと沈む" }),
  notesText: null,
};

function lab(change) {
  return checkLab({ ...good, ...change });
}

function meta(change) {
  return lab({ metaText: JSON.stringify({ ...JSON.parse(good.metaText), ...change }) });
}

describe("試作 1 つの確認", () => {
  it("決まりどおりなら、何も出ない", () => {
    expect(lab({})).toEqual({ errors: [], warnings: [] });
  });

  it("index.ts や meta.json が無いと止める", () => {
    expect(lab({ hasIndex: false }).errors).toHaveLength(1);
    expect(lab({ metaText: null }).errors).toHaveLength(1);
  });

  it("meta.json が壊れていると止める", () => {
    expect(lab({ metaText: "{ kind: " }).errors[0]).toContain("読めません");
    expect(lab({ metaText: "[]" }).errors[0]).toContain("{ } の形");
  });

  it("kind と aim が無いと止める", () => {
    expect(meta({ kind: undefined }).errors).toHaveLength(1);
    expect(meta({ aim: undefined }).errors).toHaveLength(1);
    expect(meta({ aim: "  " }).errors).toHaveLength(1);
  });

  it("場所の外へ出る kind を止める", () => {
    expect(meta({ kind: "../../x" }).errors).toHaveLength(1);
  });

  it("雛形の仮の文のままの aim を止める", () => {
    expect(meta({ aim: "(ねらいを 1 行で)" }).errors[0]).toContain("仮の文");
    const withVariants = meta({
      variants: [{ name: "ai", aim: "(この見た目のねらいを 1 行で)" }, "shu"],
    });
    expect(withVariants.errors[0]).toContain("ai");
  });

  it("author がフォルダの持ち主と違うと止める", () => {
    expect(meta({ author: "kimatata" }).errors).toHaveLength(1);
    expect(meta({ author: undefined }).errors).toHaveLength(0);
  });

  it("mode と variants の形を確かめる", () => {
    expect(meta({ mode: "swap" }).errors).toHaveLength(1);
    expect(meta({ mode: "wrap" }).errors).toHaveLength(0);
    expect(meta({ variants: ["ai"] }).errors).toHaveLength(1);
    expect(meta({ variants: ["ai", "ai"] }).errors).toHaveLength(1);
    expect(meta({ variants: ["ai", "Shu"] }).errors).toHaveLength(1);
    expect(meta({ variants: ["ai", { name: "shu", aim: "朱の面" }] }).errors).toHaveLength(0);
  });

  it("フォルダの名前が種類で始まらない時は、知らせるだけ", () => {
    const result = lab({ dir: "shizumu" });
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
  });

  it("NOTES.md が雛形のままなら、知らせるだけ", () => {
    const blank = "# button-x\n\n- ねらい:\n- 試したこと:\n";
    expect(lab({ notesText: blank }).warnings).toHaveLength(1);
    expect(lab({ notesText: blank }).errors).toHaveLength(0);
    expect(
      lab({ notesText: "# button-x\n\n- ねらい: 沈む手応え\n- 試したこと:\n" }).warnings,
    ).toHaveLength(0);
  });
});

describe("仮の文と雛形の見分け", () => {
  it("仮の文", () => {
    expect(isPlaceholder("(ねらいを 1 行で)")).toBe(true);
    expect(isPlaceholder("押すと沈む(ねらいを 1 行で)")).toBe(false);
  });

  it("項目の無い NOTES は、雛形とはみなさない", () => {
    expect(isBlankNotes("# 題\n\n自由に書いた文。\n")).toBe(false);
  });
});

describe("他の人の試作を触っていないか", () => {
  const own = "packages/labs/src/kimatata/button-block/index.ts";
  const other = "packages/labs/src/kounoti/button-shizumu/index.ts";

  it("自分のフォルダと、試作の外は通す", () => {
    const result = checkOwnership({
      author: "kimatata",
      branch: "labs/kimatata/button-block",
      changedFiles: [own, "docs/pitfalls.md", "packages/labs/kinds.json"],
    });
    expect(result).toEqual({ errors: [], warnings: [] });
  });

  it("試作のプルリクエストで他の人の試作を触ると止める", () => {
    const result = checkOwnership({
      author: "kimatata",
      branch: "labs/kimatata/button-block",
      changedFiles: [own, other],
    });
    expect(result.errors[0]).toContain("kounoti(1 件)");
  });

  it("決まった形でないブランチも、試作として扱う", () => {
    const result = checkOwnership({
      author: "kimatata",
      branch: "kimatata/parts",
      changedFiles: [other],
    });
    expect(result.errors).toHaveLength(1);
  });

  it("確認環境や採用の作業(chore/、core/)では、知らせるだけ", () => {
    for (const branch of ["chore/format", "core/button"]) {
      const result = checkOwnership({ author: "kimatata", branch, changedFiles: [other] });
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
    }
  });

  it("出した人が分からない時(手元)は、確かめない", () => {
    expect(
      checkOwnership({ author: undefined, branch: "x", changedFiles: [other] }).errors,
    ).toHaveLength(0);
  });
});
