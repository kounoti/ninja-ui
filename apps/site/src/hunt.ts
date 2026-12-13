/**
 * 忍者探しの数え方。
 *
 * 忍者には位がある。位が上がるほど、変わり身を使いやすく、じっとしていない。
 * 押すと、位ごとの確率で変わり身で逃げる。逃げなかった時に、見つけた事になる。
 * 逃げ続けて終わらない事が無いように、変わり身を使える回数には上限がある。
 */

export type Rank = "genin" | "chunin" | "jonin";

export interface RankInfo {
  label: string;
  /** 押された時に、変わり身が出る確率 */
  dodge: number;
  /** 変わり身を使える回数。使い切ると、次は必ず見つかる */
  maxDodges: number;
  /** 顔を出している時間(ms)。0 なら、押されるまで動かない */
  stayMs: number;
  /** 引っ込んでから、次の場所で顔を出すまで(ms) */
  awayMs: number;
}

export const NINJA_RANKS: Record<Rank, RankInfo> = {
  genin: { label: "下忍", dodge: 0.2, maxDodges: 1, stayMs: 0, awayMs: 0 },
  chunin: { label: "中忍", dodge: 0.5, maxDodges: 2, stayMs: 3200, awayMs: 700 },
  jonin: { label: "上忍", dodge: 0.8, maxDodges: 4, stayMs: 1500, awayMs: 450 },
};

export type PokeResult = "kawarimi" | "found" | "none";

export interface Hunt {
  /** 部屋ごとの、忍者の位 */
  ranks: Rank[];
  found: boolean[];
  /** 部屋ごとの、変わり身を使った回数 */
  dodges: number[];
}

export function createHunt(ranks: Rank[]): Hunt {
  return {
    ranks: [...ranks],
    found: ranks.map(() => false),
    dodges: ranks.map(() => 0),
  };
}

/**
 * 部屋の忍者を押す。起きた事を返す。
 * roll は 0 以上 1 未満の数。位の確率より小さい時に、変わり身になる。
 */
export function poke(hunt: Hunt, room: number, roll: number = Math.random()): PokeResult {
  const rank = hunt.ranks[room];
  if (rank === undefined || hunt.found[room]) return "none";

  const info = NINJA_RANKS[rank];
  const used = hunt.dodges[room] ?? 0;
  if (used < info.maxDodges && roll < info.dodge) {
    hunt.dodges[room] = used + 1;
    return "kawarimi";
  }
  hunt.found[room] = true;
  return "found";
}

/**
 * 次の隠れ場所。下忍と中忍は順に回る。上忍は、今の場所の他から、でたらめに選ぶ。
 * roll は 0 以上 1 未満の数。
 */
export function nextSpot(
  rank: Rank,
  current: number,
  count: number,
  roll: number = Math.random(),
): number {
  if (count <= 1) return 0;
  const step = rank === "jonin" ? 1 + Math.floor(roll * (count - 1)) : 1;
  return (current + step) % count;
}

export function foundCount(hunt: Hunt): number {
  return hunt.found.filter(Boolean).length;
}

export function allFound(hunt: Hunt): boolean {
  return hunt.found.length > 0 && foundCount(hunt) === hunt.found.length;
}
