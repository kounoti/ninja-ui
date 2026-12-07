import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 手裏剣のチェックボックス(仮の案)。
 *
 * 選ぶと、手裏剣が回りながら飛んできて、枠に刺さる。
 * 中の <input type="checkbox"> をそのまま使う。値もキーボードの操作も、元の input が持つ。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-flex;
    align-items: center;
    gap: 0.5em;
    min-block-size: 2.75rem;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  ::slotted(input) {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    margin: 0 !important;
    padding: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }

  .box {
    flex: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: 1.5em;
    block-size: 1.5em;
    border: 2px solid var(--ink);
    border-radius: 3px;
    background: var(--ninja-paper, #f3ecdf);
  }
  :host(:focus-within) .box {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  svg {
    inline-size: 130%;
    block-size: 130%;
    overflow: visible;
    scale: 0;
    transition: scale 120ms;
  }
  :host([checked]) svg { scale: 1; }
  path { fill: var(--ninja-vermilion, #c8452c); }
  circle { fill: var(--ninja-paper, #f3ecdf); }

  @media (prefers-reduced-motion: reduce) {
    svg { transition: none; }
  }
</style>
<span class="box" part="box" aria-hidden="true">
  <svg viewBox="-24 -24 48 48">
    <path d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z" />
    <circle r="3" />
  </svg>
</span>
<span><slot></slot></span>
`;

export default class CheckboxShuriken extends HTMLElement {
  #input: HTMLInputElement | null = null;
  #root: Node | null = null;
  #blade: SVGElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#blade = root.querySelector("svg") as SVGElement;
    this.addEventListener("click", (event) => {
      if (event.target !== this.#input) this.#input?.click();
    });
  }

  connectedCallback(): void {
    this.#input = this.querySelector("input");
    this.#root = this.getRootNode();
    this.#root.addEventListener("change", this.#sync);
    this.toggleAttribute("checked", Boolean(this.#input?.checked));
  }

  disconnectedCallback(): void {
    this.#root?.removeEventListener("change", this.#sync);
  }

  #sync = (): void => {
    const on = Boolean(this.#input?.checked);
    if (on === this.hasAttribute("checked")) return;
    this.toggleAttribute("checked", on);
    if (!on) return;
    // 左上から回りながら飛んできて、刺さる
    animateSafe(
      this.#blade,
      [
        { translate: "-26px -20px", rotate: "-540deg", scale: 0.4, opacity: 0 },
        { translate: "0 0", rotate: "0deg", scale: 1.25, opacity: 1, offset: 0.7 },
        { translate: "0 0", rotate: "0deg", scale: 1, opacity: 1 },
      ],
      { duration: 380, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
    );
  };
}
