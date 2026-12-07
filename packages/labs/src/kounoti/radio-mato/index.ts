import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 的(まと)のラジオボタン(仮の案)。
 *
 * 選ぶと、的の真ん中に当たって、輪が広がる。
 * 中の <input type="radio"> をそのまま使う。組の中で 1 つだけ選べる働きも、元の input が持つ。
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
    --hit: var(--ninja-vermilion, #c8452c);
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

  /* 的。外の輪と、内の輪 */
  .target {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    inline-size: 1.6em;
    block-size: 1.6em;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: radial-gradient(circle, #0000 44%, var(--ink) 46% 54%, #0000 56%),
      var(--ninja-paper, #f3ecdf);
  }
  :host(:focus-within) .target {
    outline: 2px solid var(--hit);
    outline-offset: 3px;
  }
  .hit {
    inline-size: 36%;
    block-size: 36%;
    border-radius: 50%;
    background: var(--hit);
    scale: 0;
    transition: scale 120ms;
  }
  :host([checked]) .hit { scale: 1; }
  .ring {
    position: absolute;
    inset: 0;
    border: 2px solid var(--hit);
    border-radius: 50%;
    opacity: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .hit { transition: none; }
  }
</style>
<span class="target" part="target" aria-hidden="true">
  <span class="hit"></span>
  <span class="ring"></span>
</span>
<span><slot></slot></span>
`;

export default class RadioMato extends HTMLElement {
  #input: HTMLInputElement | null = null;
  #root: Node | null = null;
  #hit: HTMLElement;
  #ring: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#hit = root.querySelector(".hit") as HTMLElement;
    this.#ring = root.querySelector(".ring") as HTMLElement;
    this.addEventListener("click", (event) => {
      if (event.target !== this.#input) this.#input?.click();
    });
  }

  connectedCallback(): void {
    this.#input = this.querySelector("input");
    // 同じ組の別の 1 つが選ばれた時も、自分の見た目を合わせる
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
    animateSafe(this.#hit, [{ scale: 0 }, { scale: 1.5, offset: 0.6 }, { scale: 1 }], {
      duration: 260,
      easing: "ease-out",
    });
    animateSafe(
      this.#ring,
      [
        { scale: 0.4, opacity: 0.9 },
        { scale: 1.9, opacity: 0 },
      ],
      {
        duration: 420,
        easing: "ease-out",
      },
    );
  };
}
