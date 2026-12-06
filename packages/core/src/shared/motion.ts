import { prefersReducedMotion } from "./a11y";

/**
 * 動きの参考値。
 *
 * ここは「決まり」ではなく「参考」。labs の案は使わなくてよい。
 * 採用した部品に共通する値が見えてきたら、ここへ取り出して揃える。
 */
export const DURATION = {
  /** 押した瞬間の沈み */
  tap: 90,
  /** 離した後の戻り */
  settle: 420,
  /** 回る、開くなどの大きな動き */
  travel: 520,
} as const;

export const EASE = {
  /** 重さを感じる沈み */
  sink: "cubic-bezier(0.3, 0, 0.8, 0.15)",
  /** 少し行き過ぎて戻る */
  spring: "cubic-bezier(0.2, 1.6, 0.35, 1)",
  /** すっと止まる */
  glide: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

/**
 * 「動きを減らす」設定の時は何もしない `Element.animate`。
 * 動きが無くても最終の見た目になるよう、呼ぶ側は先にスタイルを確定させておく。
 */
export function animateSafe(
  el: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | null {
  if (prefersReducedMotion() || typeof el.animate !== "function") return null;
  return el.animate(keyframes, options);
}
