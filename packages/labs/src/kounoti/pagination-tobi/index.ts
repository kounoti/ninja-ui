import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 飛び移るページ送り(仮の案)。
 *
 * ページを替えると、小さな手裏剣が、いまのページの上へ弧を描いて飛び移る。
 * 元のページ送りはそのまま残し、外側を包むだけ(mode: wrap)。
 * いまのページは、中の `aria-current` が付いた要素から読む。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: block; position: relative; padding-block-start: 18px; }
  :host([hidden]) { display: none; }

  .mark {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    inline-size: 16px;
    block-size: 16px;
    margin-inline-start: -8px;
    pointer-events: none;
    opacity: 0;
    transition: translate 360ms cubic-bezier(0.3, 0, 0.2, 1);
  }
  .mark.on { opacity: 1; }
  svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; }
  path { fill: var(--ninja-vermilion, #c8452c); }

  @media (prefers-reduced-motion: reduce) {
    .mark { transition: none; }
  }
</style>
<span class="mark" aria-hidden="true">
  <svg viewBox="-24 -24 48 48"><path d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z" /></svg>
</span>
<slot></slot>
`;

export default class PaginationTobi extends HTMLElement {
  #mark: HTMLElement;
  #blade: SVGElement;
  #watcher: MutationObserver;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#mark = root.querySelector(".mark") as HTMLElement;
    this.#blade = root.querySelector("svg") as SVGElement;
    this.#watcher = new MutationObserver(() => this.#place(true));
    root.querySelector("slot")?.addEventListener("slotchange", () => this.#place(false));
  }

  connectedCallback(): void {
    this.#watcher.observe(this, {
      attributes: true,
      attributeFilter: ["aria-current"],
      subtree: true,
    });
    this.#place(false);
  }

  disconnectedCallback(): void {
    this.#watcher.disconnect();
  }

  #place(hop: boolean): void {
    const current = this.querySelector("[aria-current]");
    if (!current) return;
    const host = this.getBoundingClientRect();
    const rect = current.getBoundingClientRect();
    this.#mark.style.translate = `${rect.left - host.left + rect.width / 2}px 0`;
    this.#mark.classList.add("on");
    if (!hop) return;
    // 横の移動は CSS に任せ、縦の跳ねと回転だけをここで足す。合わせると弧になる
    animateSafe(
      this.#blade,
      [
        { translate: "0 0", rotate: "0deg" },
        { translate: "0 -14px", rotate: "360deg", offset: 0.5 },
        { translate: "0 0", rotate: "720deg" },
      ],
      { duration: 360, easing: "ease-in-out" },
    );
  }
}
