/**
 * 忍者探しの数え方。部屋ごとに、忍者を見つけたかを覚える。
 * 忍者の出方と変わり身は、部品(kakure-ninja)が持つ。
 */

export type Rank = "genin" | "chunin" | "jonin";

export interface Hunt {
  /** 部屋ごとの、忍者の位 */
  ranks: Rank[];
  found: boolean[];
}

export function createHunt(ranks: Rank[]): Hunt {
  return { ranks: [...ranks], found: ranks.map(() => false) };
}

/** 部屋の忍者を、見つけた事にする。数が増えた時だけ true を返す */
export function markFound(hunt: Hunt, room: number): boolean {
  if (hunt.found[room] !== false) return false;
  hunt.found[room] = true;
  return true;
}

export function foundCount(hunt: Hunt): number {
  return hunt.found.filter(Boolean).length;
}

export function allFound(hunt: Hunt): boolean {
  return hunt.found.length > 0 && foundCount(hunt) === hunt.found.length;
}
