import { describe, expect, it } from "vitest";
import { kindFromDir, labKey, normalizeVariants, parseLabPath, tagNameFor } from "./naming";

describe("parseLabPath", () => {
  it("glob のパスからユーザー名と案のフォルダを取り出す", () => {
    expect(parseLabPath("../src/kounoti/button-shizumu/index.ts")).toEqual({
      user: "kounoti",
      dir: "button-shizumu",
    });
    expect(parseLabPath("../src/kimatata/donden/meta.json")).toEqual({
      user: "kimatata",
      dir: "donden",
    });
  });

  it("階層が足りない、または深すぎるパスは拾わない", () => {
    expect(parseLabPath("../src/kounoti/index.ts")).toBeNull();
    expect(parseLabPath("../src/kounoti/button/parts/index.ts")).toBeNull();
  });

  it("タグ名にできない名前は拾わない", () => {
    expect(parseLabPath("../src/Kounoti/button/index.ts")).toBeNull();
    expect(parseLabPath("../src/kounoti/button_shizumu/index.ts")).toBeNull();
    expect(parseLabPath("../src/kounoti/-button/index.ts")).toBeNull();
  });
});

describe("tagNameFor", () => {
  it("人の名前が入るので、同じ種類の案でも重ならない", () => {
    const a = tagNameFor({ user: "kounoti", dir: "button-shizumu" });
    const b = tagNameFor({ user: "kimatata", dir: "button-shizumu" });
    expect(a).toBe("labs-kounoti-button-shizumu");
    expect(b).not.toBe(a);
  });

  it("カスタム要素の名前として有効な形になる", () => {
    const tag = tagNameFor({ user: "ukapmihs", dir: "dialog-fusuma" });
    expect(tag).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/);
  });
});

describe("labKey / kindFromDir", () => {
  it("URL に載せる短い名前を作る", () => {
    expect(labKey({ user: "kounoti", dir: "menu-shuriken" })).toBe("kounoti/menu-shuriken");
  });

  it("フォルダ名の最初の語を種類とみなす", () => {
    expect(kindFromDir("button-shizumu")).toBe("button");
    expect(kindFromDir("donden")).toBe("donden");
  });
});

describe("normalizeVariants", () => {
  it("名前だけでも、ねらいつきでも書ける", () => {
    expect(normalizeVariants(["block", { name: "carved", aim: "彫った木札" }])).toEqual([
      { name: "block" },
      { name: "carved", aim: "彫った木札" },
    ]);
  });

  it("属性の値にできない名前と、重なった名前は読み飛ばす", () => {
    expect(normalizeVariants(["block", "Carved!", "block", { name: "endgrain" }])).toEqual([
      { name: "block" },
      { name: "endgrain" },
    ]);
  });

  it("2 つに満たない時は、見た目違いが無い物として扱う", () => {
    expect(normalizeVariants(["only"])).toEqual([]);
    expect(normalizeVariants(undefined)).toEqual([]);
    expect(normalizeVariants("block")).toEqual([]);
  });
});
