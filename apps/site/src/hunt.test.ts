import { describe, expect, it } from "vitest";
import { allFound, createHunt, foundCount, markFound } from "./hunt";

describe("忍者探し", () => {
  it("見つけると、数が 1 つ増える", () => {
    const hunt = createHunt(["genin", "chunin", "jonin"]);
    expect(markFound(hunt, 1)).toBe(true);
    expect(hunt.found).toEqual([false, true, false]);
    expect(foundCount(hunt)).toBe(1);
  });

  it("見つけた後は、もう 1 度見つけても数えない", () => {
    const hunt = createHunt(["genin"]);
    markFound(hunt, 0);
    expect(markFound(hunt, 0)).toBe(false);
    expect(foundCount(hunt)).toBe(1);
  });

  it("全員を見つけた時だけ、そろったとみなす", () => {
    const hunt = createHunt(["genin", "chunin"]);
    expect(allFound(hunt)).toBe(false);
    markFound(hunt, 0);
    expect(allFound(hunt)).toBe(false);
    markFound(hunt, 1);
    expect(allFound(hunt)).toBe(true);
    expect(allFound(createHunt([]))).toBe(false);
  });

  it("無い部屋は、数えない", () => {
    const hunt = createHunt(["genin"]);
    expect(markFound(hunt, 3)).toBe(false);
    expect(markFound(hunt, -1)).toBe(false);
    expect(hunt.found).toEqual([false]);
  });
});
