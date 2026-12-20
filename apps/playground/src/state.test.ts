import { describe, expect, it } from "vitest";
import { joinPick, parseState, resolvePicks, serializeState, splitPick } from "./state";

describe("parseState", () => {
  it("何も無ければ、並べる・全幅で始まる", () => {
    expect(parseState("")).toEqual({
      view: "split",
      width: "full",
      font: "yuji-boku",
      kind: null,
      picks: {},
    });
  });

  it("知らない値は既定に戻す", () => {
    const state = parseState("?view=sideways&w=watch&font=unknown");
    expect(state.view).toBe("split");
    expect(state.width).toBe("full");
    expect(state.font).toBe("yuji-boku");
  });

  it("フォントの選択を読み取る", () => {
    expect(parseState("?font=reggae-one").font).toBe("reggae-one");
    expect(parseState("?font=none").font).toBe("none");
  });

  it("案の選択と「元のまま」を読み分ける", () => {
    const state = parseState("?pick=button:kounoti/button-shizumu&pick=menu:-&pick=broken");
    expect(state.picks).toEqual({
      button: "kounoti/button-shizumu",
      menu: null,
    });
  });
});

describe("serializeState", () => {
  it("書いて読むと、同じ状態に戻る", () => {
    const state = {
      view: "after" as const,
      width: "phone" as const,
      font: "none" as const,
      kind: "button",
      picks: { menu: null, button: "kimatata/button-kunai" },
    };
    expect(parseState(serializeState(state))).toEqual(state);
  });
});

describe("resolvePicks", () => {
  const candidates = {
    button: ["kimatata/button-kunai", "kounoti/button-shizumu"],
    menu: ["kounoti/menu-shuriken"],
  };

  it("指定の無い種類には、最初の案を当てる", () => {
    expect(resolvePicks({}, candidates)).toEqual({
      button: "kimatata/button-kunai",
      menu: "kounoti/menu-shuriken",
    });
  });

  it("「元のまま」は、そのまま尊重する", () => {
    expect(resolvePicks({ menu: null }, candidates).menu).toBeNull();
  });

  it("消えた案が指定されていたら、最初の案に戻す", () => {
    expect(resolvePicks({ button: "nobody/button-gone" }, candidates).button).toBe(
      "kimatata/button-kunai",
    );
  });

  it("候補に無い種類の指定は、結果に持ち込まない", () => {
    expect(resolvePicks({ dialog: "x/dialog-y" }, candidates)).not.toHaveProperty("dialog");
  });
});

describe("splitPick / joinPick", () => {
  it("案の名前と、見た目(variant)を分ける", () => {
    expect(splitPick("kimatata/button-wood@carved")).toEqual({
      key: "kimatata/button-wood",
      variant: "carved",
    });
    expect(splitPick("kounoti/button-shizumu")).toEqual({
      key: "kounoti/button-shizumu",
      variant: null,
    });
  });

  it("見た目が無ければ、案の名前だけにする", () => {
    expect(joinPick("a/b", "x")).toBe("a/b@x");
    expect(joinPick("a/b", null)).toBe("a/b");
    expect(joinPick("a/b")).toBe("a/b");
  });
});

describe("見た目(variant)つきの選択", () => {
  const candidates = {
    button: ["kimatata/button-wood", "kounoti/button-shizumu"],
  };
  const variants = { "kimatata/button-wood": ["block", "carved", "endgrain"] };

  it("URL に書いて読むと、同じ選択に戻る", () => {
    const state = {
      view: "after" as const,
      width: "full" as const,
      font: "yuji-boku" as const,
      kind: null,
      picks: { button: "kimatata/button-wood@carved" },
    };
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it("目録にある見た目は、そのまま通す", () => {
    expect(
      resolvePicks({ button: "kimatata/button-wood@carved" }, candidates, variants).button,
    ).toBe("kimatata/button-wood@carved");
  });

  it("先頭の見た目は既定なので、案の名前だけに揃える", () => {
    expect(
      resolvePicks({ button: "kimatata/button-wood@block" }, candidates, variants).button,
    ).toBe("kimatata/button-wood");
  });

  it("消えた見た目が指定されていたら、案は残して既定の見た目に戻す", () => {
    expect(resolvePicks({ button: "kimatata/button-wood@gone" }, candidates, variants).button).toBe(
      "kimatata/button-wood",
    );
    expect(resolvePicks({ button: "kounoti/button-shizumu@x" }, candidates, variants).button).toBe(
      "kounoti/button-shizumu",
    );
  });

  it("案ごと消えていたら、最初の案に戻す", () => {
    expect(resolvePicks({ button: "nobody/gone@carved" }, candidates, variants).button).toBe(
      "kimatata/button-wood",
    );
  });
});
