import { describe, expect, it } from "vitest";
import { parseState, resolvePicks, serializeState } from "./state";

describe("parseState", () => {
  it("何も無ければ、並べる・全幅で始まる", () => {
    expect(parseState("")).toEqual({
      view: "split",
      width: "full",
      kind: null,
      picks: {},
    });
  });

  it("知らない値は既定に戻す", () => {
    const state = parseState("?view=sideways&w=watch");
    expect(state.view).toBe("split");
    expect(state.width).toBe("full");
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
