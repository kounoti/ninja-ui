/**
 * 忍者探しの数え方。
 *
 * 各部屋の忍者は、1 回目に押すと変わり身で逃げる。数に入るのは、逃げた先で見つけた時だけ。
 */

/** hiding = 最初の隠れ場所にいる / escaped = 変わり身で逃げた先にいる / found = 見つけた */
export type NinjaState = "hiding" | "escaped" | "found";

export type PokeResult = "kawarimi" | "found" | "none";

export interface Hunt {
  states: NinjaState[];
}

export function createHunt(rooms: number): Hunt {
  return { states: Array.from({ length: rooms }, () => "hiding" as const) };
}

/** 部屋の忍者を押す。起きた事を返す。 */
export function poke(hunt: Hunt, room: number): PokeResult {
  const state = hunt.states[room];
  if (state === "hiding") {
    hunt.states[room] = "escaped";
    return "kawarimi";
  }
  if (state === "escaped") {
    hunt.states[room] = "found";
    return "found";
  }
  return "none";
}

export function foundCount(hunt: Hunt): number {
  return hunt.states.filter((state) => state === "found").length;
}

export function allFound(hunt: Hunt): boolean {
  return hunt.states.length > 0 && foundCount(hunt) === hunt.states.length;
}
