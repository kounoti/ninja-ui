/**
 * 利用者が「動きを減らす」を設定しているか。
 * core の部品は必ずこれに従う。labs では使うかどうかは自由。
 */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
