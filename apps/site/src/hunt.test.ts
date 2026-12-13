import { describe, expect, it } from "vitest";
import { allFound, createHunt, foundCount, NINJA_RANKS, nextSpot, poke, type Rank } from "./hunt";

/** 必ず変わり身になる目と、必ずならない目 */
const DODGE = 0;
const HIT = 0.99;

const ORDER: Rank[] = ["genin", "chunin", "jonin"];

describe("忍者の位", () => {
  it("位が上がるほど、変わり身が出やすく、使える回数も多い", () => {
    const [genin, chunin, jonin] = ORDER.map((rank) => NINJA_RANKS[rank]);
    expect(genin?.dodge).toBeLessThan(chunin?.dodge ?? 0);
    expect(chunin?.dodge).toBeLessThan(jonin?.dodge ?? 0);
    expect(genin?.maxDodges).toBeLessThan(chunin?.maxDodges ?? 0);
    expect(chunin?.maxDodges).toBeLessThan(jonin?.maxDodges ?? 0);
  });

  it("下忍は動かない。上忍は、中忍より短い間しか顔を出さない", () => {
    expect(NINJA_RANKS.genin.stayMs).toBe(0);
    expect(NINJA_RANKS.jonin.stayMs).toBeGreaterThan(0);
    expect(NINJA_RANKS.jonin.stayMs).toBeLessThan(NINJA_RANKS.chunin.stayMs);
  });

  it("変わり身になるかは、位の確率で決まる", () => {
    for (const rank of ORDER) {
      const { dodge } = NINJA_RANKS[rank];
      expect(poke(createHunt([rank]), 0, dodge - 0.01)).toBe("kawarimi");
      expect(poke(createHunt([rank]), 0, dodge)).toBe("found");
    }
  });

  it("変わり身を使い切ると、次は必ず見つかる", () => {
    for (const rank of ORDER) {
      const hunt = createHunt([rank]);
      for (let i = 0; i < NINJA_RANKS[rank].maxDodges; i++) {
        expect(poke(hunt, 0, DODGE)).toBe("kawarimi");
      }
      expect(poke(hunt, 0, DODGE)).toBe("found");
    }
  });
});

describe("忍者探し", () => {
  it("変わり身の時は、数に入らない", () => {
    const hunt = createHunt(ORDER);
    expect(poke(hunt, 2, DODGE)).toBe("kawarimi");
    expect(foundCount(hunt)).toBe(0);
  });

  it("変わり身にならなければ、1 回目でも見つかる", () => {
    const hunt = createHunt(ORDER);
    expect(poke(hunt, 1, HIT)).toBe("found");
    expect(foundCount(hunt)).toBe(1);
  });

  it("見つけた後は、押しても何も起きない", () => {
    const hunt = createHunt(ORDER);
    poke(hunt, 2, HIT);
    expect(poke(hunt, 2, HIT)).toBe("none");
    expect(poke(hunt, 2, DODGE)).toBe("none");
    expect(foundCount(hunt)).toBe(1);
  });

  it("部屋ごとに別々に数える", () => {
    const hunt = createHunt(ORDER);
    poke(hunt, 1, DODGE);
    expect(hunt.dodges).toEqual([0, 1, 0]);
    expect(hunt.found).toEqual([false, false, false]);
  });

  it("全員を見つけた時だけ、そろったとみなす", () => {
    const hunt = createHunt(["genin", "jonin"]);
    poke(hunt, 0, HIT);
    expect(allFound(hunt)).toBe(false);
    poke(hunt, 1, HIT);
    expect(allFound(hunt)).toBe(true);
  });

  it("無い部屋を押しても、何も起きない", () => {
    const hunt = createHunt(["genin"]);
    expect(poke(hunt, 5, HIT)).toBe("none");
    expect(foundCount(hunt)).toBe(0);
  });
});

describe("次の隠れ場所", () => {
  it("下忍と中忍は、順に回る", () => {
    expect(nextSpot("genin", 0, 2)).toBe(1);
    expect(nextSpot("genin", 1, 2)).toBe(0);
    expect(nextSpot("chunin", 2, 3)).toBe(0);
  });

  it("上忍は、今の場所の他から選ぶ", () => {
    for (const roll of [0, 0.3, 0.6, 0.99]) {
      const next = nextSpot("jonin", 2, 5, roll);
      expect(next).not.toBe(2);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(5);
    }
    expect(nextSpot("jonin", 2, 5, 0)).toBe(3);
    expect(nextSpot("jonin", 2, 5, 0.99)).toBe(1);
  });

  it("場所が 1 つなら、動かない", () => {
    expect(nextSpot("jonin", 0, 1)).toBe(0);
  });
});
