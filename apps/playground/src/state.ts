/**
 * 確認環境の状態を URL に載せる。
 * URL を送れば、他の人が同じ画面(同じタブ、同じ案)を開ける。
 */

export const VIEWS = ["before", "after", "split", "compare"] as const;
export type View = (typeof VIEWS)[number];

export const WIDTHS = ["full", "pc", "tablet", "phone"] as const;
export type Width = (typeof WIDTHS)[number];

export const FONTS = ["yuji-boku", "kaisei-decol", "reggae-one", "dotgothic16", "none"] as const;
export type PreviewFont = (typeof FONTS)[number];

/**
 * 種類 → 当てる案。null は「元のまま」。
 * 見た目違い(variant)を選んだ時は、`kimatata/button-wood@carved` のように後ろに付く。
 * 付いていなければ、その案の既定の見た目。
 */
export type Picks = Record<string, string | null>;

export interface State {
  view: View;
  width: Width;
  /** アフター側で使う書体 */
  font: PreviewFont;
  /** 触り比べで見る種類 */
  kind: string | null;
  /** URL に明示された選択だけ。既定は resolvePicks が埋める */
  picks: Picks;
}

const NONE = "-";
const VARIANT_MARK = "@";

/** `kimatata/button-wood@carved` を、案の名前と見た目に分ける */
export function splitPick(pick: string): {
  key: string;
  variant: string | null;
} {
  const at = pick.indexOf(VARIANT_MARK);
  if (at < 0) return { key: pick, variant: null };
  return { key: pick.slice(0, at), variant: pick.slice(at + 1) || null };
}

export function joinPick(key: string, variant?: string | null): string {
  return variant ? `${key}${VARIANT_MARK}${variant}` : key;
}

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
    font: oneOf(FONTS, params.get("font"), "yuji-boku"),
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
  if (state.font !== "yuji-boku") params.set("font", state.font);
  if (state.kind) params.set("kind", state.kind);
  for (const pick of picksToParams(state.picks)) params.append("pick", pick);
  return `?${params.toString()}`;
}

/**
 * 明示されていない種類には、最初の案を当てる。
 * 存在しない案が指定されていた時(案が消された、URL が古い)も、最初の案に戻す。
 *
 * 見た目(variant)は、案ごとの一覧(variants)にある時だけ通す。
 * 先頭は既定の見た目なので、案の名前だけに揃える(同じ画面の URL が 2 通りにならないように)。
 */
export function resolvePicks(
  explicit: Picks,
  candidates: Record<string, string[]>,
  variants: Record<string, string[]> = {},
): Picks {
  const resolved: Picks = {};
  for (const [kind, keys] of Object.entries(candidates)) {
    const chosen = explicit[kind];
    if (chosen === null) {
      resolved[kind] = null;
      continue;
    }
    const { key, variant } = splitPick(chosen ?? "");
    if (!keys.includes(key)) {
      resolved[kind] = keys[0] ?? null;
      continue;
    }
    const known = variants[key] ?? [];
    const keep = variant !== null && known.indexOf(variant) > 0;
    resolved[kind] = joinPick(key, keep ? variant : null);
  }
  return resolved;
}
