import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 閂(かんぬき)のスイッチ(仮の案)。
 *
 * 入れると、閂が横にすべって、受け金具にがちゃりと掛かる。
 * 中の <input type="checkbox"> をそのまま使う。値もキーボードの操作も、元の input が持つ。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-flex;
    align-items: center;
    gap: 0.6em;
    min-block-size: 2.75rem;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
  }
  :host([hidden]) { display: none; }

  /* 元の input は見えなくするだけで、働きは残す。置いたページの指定に負けないよう !important */
  ::slotted(input) {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    margin: 0 !important;
    padding: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }

  .track {
    position: relative;
    flex: none;
    box-sizing: border-box;
    inline-size: 3.4em;
    block-size: 1.7em;
    border: 2px solid var(--ink);
    border-radius: 4px;
    background: var(--paper);
  }
  :host(:focus-within) .track {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  /* 受け金具 */
  .track::after {
    content: "";
    position: absolute;
    inset-block: 12%;
    inset-inline-end: 3px;
    inline-size: 5px;
    border-radius: 1px;
    background: var(--ink);
  }
  .bolt {
    position: absolute;
    inset-block: 24%;
    inset-inline-start: 3px;
    inline-size: 52%;
    border-radius: 2px;
    background: var(--ink);
    transition:
      translate 320ms cubic-bezier(0.2, 1.6, 0.35, 1),
      background 200ms;
  }
  :host([checked]) .bolt {
    translate: 68% 0;
    background: var(--ninja-vermilion, #c8452c);
  }

  @media (prefers-reduced-motion: reduce) {
    .bolt { transition: none; }
  }
</style>
<span class="track" part="track" aria-hidden="true"><span class="bolt"></span></span>
<span><slot></slot></span>
`;

export default class SwitchKannuki extends HTMLElement {
  #input: HTMLInputElement | null = null;
  #root: Node | null = null;
  #track: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#track = root.querySelector(".track") as HTMLElement;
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
    // 掛かった・外れた瞬間に、枠が少し揺れる
    animateSafe(
      this.#track,
      [{ translate: "0 0" }, { translate: on ? "2px 0" : "-2px 0" }, { translate: "0 0" }],
      { duration: 160, delay: 180, easing: "ease-out" },
    );
  };
}
