import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 鉤縄(かぎなわ)の「先頭へ戻る」(仮の案)。
 *
 * 押すと、鉤の付いた縄が上へしゅっと伸びて掛かり、それを伝うようにページが先頭まで戻る。
 * 元のリンクはそのまま残し、外側を包むだけ(mode: wrap)。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  /* 元のリンクの置き場所を変えないよう、自分は箱を持たない */
  :host { display: contents; }
  :host([hidden]) { display: none; }

  .rope {
    position: fixed;
    inset-block-start: 0;
    inline-size: 3px;
    margin-inline-start: -1.5px;
    background: var(--ninja-ink, #17161c);
    transform-origin: 50% 100%;
    opacity: 0;
    pointer-events: none;
    z-index: 20;
  }
  /* 鉤 */
  .rope::before {
    content: "";
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: -7px;
    inline-size: 17px;
    block-size: 10px;
    box-sizing: border-box;
    border: 3px solid var(--ninja-ink, #17161c);
    border-block-end: 0;
    border-radius: 9px 9px 0 0;
  }
</style>
<slot></slot>
<span class="rope" aria-hidden="true"></span>
`;

export default class TotopKaginawa extends HTMLElement {
  #rope: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#rope = root.querySelector(".rope") as HTMLElement;
    this.addEventListener("click", this.#onClick);
  }

  #onClick = (event: MouseEvent): void => {
    const link = (event.target as Element).closest("a, button");
    if (!link || !this.contains(link)) return;

    const rect = link.getBoundingClientRect();
    this.#rope.style.insetInlineStart = `${rect.left + rect.width / 2}px`;
    this.#rope.style.blockSize = `${Math.max(0, rect.top)}px`;

    const shoot = animateSafe(
      this.#rope,
      [
        { scale: "1 0", opacity: 1 },
        { scale: "1 1", opacity: 1 },
      ],
      { duration: 220, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "forwards" },
    );
    // 動きを減らす設定の時は、元のリンクの働きに任せる
    if (!shoot) return;

    event.preventDefault();
    shoot.addEventListener("finish", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      animateSafe(this.#rope, [{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        delay: 500,
        fill: "forwards",
      })?.addEventListener("finish", () => shoot.cancel());
    });
  };
}
