/**
 * ビフォーのページの部品を、Ninja UI の部品に載せ替える。
 *
 * アフターのページを別に作らず、ビフォーのページ + 載せ替えの規則からアフターを作る。
 * 規則は各案の meta.json(replaces / mode)から来るので、
 * 3人が同じ「載せ替え表」を編集してぶつかることがない。
 */

export interface SwapRule {
  /** 載せ替える要素の CSS セレクタ */
  selector: string;
  /** 載せ替え先のタグ名 */
  tag: string;
  /**
   * replace = 元の要素を置き換え、中身と属性を引き継ぐ
   * wrap    = 元の要素を残し、外側を包む(本物のリンクを残したい時など)
   */
  mode: "replace" | "wrap";
  /** 見た目違い。載せ替えた要素の `variant` 属性に付ける。無ければ付けない(既定の見た目) */
  variant?: string | null;
}

/** 載せ替えた要素に付ける印。確認環境が「どこを替えたか」を示すのに使う */
export const SWAPPED_ATTR = "data-ninja-swapped";

// 元のサイトの見た目の指定は、新しい部品には持ち込まない。
// 部品が自分の見た目を持つので、二重に当たると崩れる。
const NOT_COPIED = new Set(["class", "style"]);

/** 規則を当て、載せ替えた数を返す。 */
export function applySwap(root: ParentNode, rule: SwapRule): number {
  let count = 0;
  for (const el of Array.from(root.querySelectorAll(rule.selector))) {
    const next = el.ownerDocument.createElement(rule.tag);
    next.setAttribute(SWAPPED_ATTR, rule.selector);

    if (rule.mode === "wrap") {
      el.replaceWith(next);
      next.append(el);
    } else {
      for (const attr of Array.from(el.attributes)) {
        if (!NOT_COPIED.has(attr.name)) next.setAttribute(attr.name, attr.value);
      }
      next.append(...Array.from(el.childNodes));
      el.replaceWith(next);
    }
    // 元の要素から引き継いだ値より、選んだ見た目を優先する
    if (rule.variant) next.setAttribute("variant", rule.variant);
    count += 1;
  }
  return count;
}
