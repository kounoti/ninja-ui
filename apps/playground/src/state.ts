/**
 * 確認環境の状態を URL に載せる。
 * URL を送れば、他の人が同じ画面(同じタブ、同じ案)を開ける。
 */

export const VIEWS = ["before", "after", "split", "compare"] as const;
export type View = (typeof VIEWS)[number];

export const WIDTHS = ["full", "pc", "tablet", "phone"] as const;
export type Width = (typeof WIDTHS)[number];

/** 種類 → 当てる案の名前。null は「元のまま」 */
export type Picks = Record<string, string | null>;

export interface State {
  view: View;
  width: Width;
  /** 触り比べで見る種類 */
  kind: string | null;
  /** URL に明示された選択だけ。既定は resolvePicks が埋める */
  picks: Picks;
}

const NONE = "-";

function oneOf<T extends string>(list: readonly T[], value: string | null, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

export function parseState(search: string): State {
  const params = new URLSearchParams(search);
  const picks: Picks = {};
  for (const entry of params.getAll("pick")) {
    const at = entry.indexOf(":");
    if (at <= 0) continue;
    const kind = entry.slice(0, at);
    const key = entry.slice(at + 1);
    picks[kind] = key === NONE || key === "" ? null : key;
  }
  return {
    view: oneOf(VIEWS, params.get("view"), "split"),
    width: oneOf(WIDTHS, params.get("w"), "full"),
    kind: params.get("kind"),
    picks,
  };
}

export function picksToParams(picks: Picks): string[] {
  return Object.entries(picks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kind, key]) => `${kind}:${key ?? NONE}`);
}

export function serializeState(state: State): string {
  const params = new URLSearchParams();
  params.set("view", state.view);
  if (state.width !== "full") params.set("w", state.width);
  if (state.kind) params.set("kind", state.kind);
  for (const pick of picksToParams(state.picks)) params.append("pick", pick);
  return `?${params.toString()}`;
}

/**
 * 明示されていない種類には、最初の案を当てる。
 * 存在しない案が指定されていた時(案が消された、URL が古い)も、最初の案に戻す。
 */
export function resolvePicks(explicit: Picks, candidates: Record<string, string[]>): Picks {
  const resolved: Picks = {};
  for (const [kind, keys] of Object.entries(candidates)) {
    const chosen = explicit[kind];
    if (chosen === null) resolved[kind] = null;
    else if (chosen !== undefined && keys.includes(chosen)) resolved[kind] = chosen;
    else resolved[kind] = keys[0] ?? null;
  }
  return resolved;
}
