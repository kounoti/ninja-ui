import { describe, expect, it } from "vitest";
import { allFound, createHunt, foundCount, poke } from "./hunt";

describe("忍者探し", () => {
  it("1 回目は変わり身で、数に入らない", () => {
    const hunt = createHunt(3);
    expect(poke(hunt, 0)).toBe("kawarimi");
    expect(foundCount(hunt)).toBe(0);
  });

  it("逃げた先で押すと、数に入る", () => {
    const hunt = createHunt(3);
    poke(hunt, 1);
    expect(poke(hunt, 1)).toBe("found");
    expect(foundCount(hunt)).toBe(1);
  });

  it("見つけた後は、押しても何も起きない", () => {
    const hunt = createHunt(3);
    poke(hunt, 2);
    poke(hunt, 2);
    expect(poke(hunt, 2)).toBe("none");
    expect(foundCount(hunt)).toBe(1);
  });

  it("部屋ごとに別々に数える", () => {
    const hunt = createHunt(3);
    poke(hunt, 0);
    expect(poke(hunt, 1)).toBe("kawarimi");
    expect(foundCount(hunt)).toBe(0);
  });

  it("全員を見つけた時だけ、そろったとみなす", () => {
    const hunt = createHunt(2);
    poke(hunt, 0);
    poke(hunt, 0);
    poke(hunt, 1);
    expect(allFound(hunt)).toBe(false);
    poke(hunt, 1);
    expect(allFound(hunt)).toBe(true);
  });

  it("無い部屋を押しても、何も起きない", () => {
    const hunt = createHunt(1);
    expect(poke(hunt, 5)).toBe("none");
    expect(foundCount(hunt)).toBe(0);
  });
});
