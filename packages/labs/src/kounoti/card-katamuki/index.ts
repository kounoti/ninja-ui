import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 傾くカード(仮の案)。
 *
 * 指やカーソルの位置に向かって、板がそっと傾く。離すと、ばねのように戻る。
 * 当てた所には、刃の光のような筋が走る。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    perspective: 700px;
    --paper: var(--ninja-paper, #f3ecdf);
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  .card {
    position: relative;
    overflow: hidden;
    block-size: 100%;
    box-sizing: border-box;
    padding: 1.1rem 1.2rem;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 4px 0 var(--ink);
    transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transition: transform 520ms cubic-bezier(0.2, 1.6, 0.35, 1);
    will-change: transform;
  }
  /* 触っている間は、遅れずに付いてくる */
  .card.live { transition: transform 60ms linear; }

  .glint {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      circle at var(--gx, 50%) var(--gy, 50%),
      rgb(255 255 255 / 55%),
      #0000 42%
    );
    opacity: 0;
    transition: opacity 200ms;
    pointer-events: none;
  }
  .card.live .glint { opacity: 1; }

  ::slotted(h3) { margin: 0 0 0.4em; font-size: 1.1rem; }
  ::slotted(p) { margin: 0 0 0.4em; }
  ::slotted(.meta) { font-size: 0.85em; opacity: 0.75; }

  @media (prefers-reduced-motion: reduce) {
    .card, .card.live { transition: none; }
  }
</style>
<div class="card" part="base">
  <slot></slot>
  <span class="glint" aria-hidden="true"></span>
</div>
`;

const MAX_TILT = 9;

export default class CardKatamuki extends HTMLElement {
  #card: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#card = root.querySelector(".card") as HTMLElement;

    this.addEventListener("pointermove", this.#tilt);
    this.addEventListener("pointerdown", this.#tilt);
    for (const type of ["pointerleave", "pointerup", "pointercancel"]) {
      this.addEventListener(type, this.#rest);
    }
  }

  connectedCallback(): void {
    // 元が <li> だった所に載った時も、読み上げで「項目」と分かるようにする
    if (this.parentElement?.matches("ul, ol") && !this.hasAttribute("role")) {
      this.setAttribute("role", "listitem");
    }
  }

  #tilt = (event: PointerEvent): void => {
    if (prefersReducedMotion()) return;
    const rect = this.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    this.#card.classList.add("live");
    this.#card.style.setProperty("--ry", `${(x - 0.5) * 2 * MAX_TILT}deg`);
    this.#card.style.setProperty("--rx", `${(0.5 - y) * 2 * MAX_TILT}deg`);
    this.#card.style.setProperty("--gx", `${x * 100}%`);
    this.#card.style.setProperty("--gy", `${y * 100}%`);
  };

  #rest = (event: Event): void => {
    // マウスは、指を離しても上に乗っている間は傾けたままにする
    if (event.type === "pointerup" && (event as PointerEvent).pointerType === "mouse") return;
    this.#card.classList.remove("live");
    this.#card.style.setProperty("--rx", "0deg");
    this.#card.style.setProperty("--ry", "0deg");
  };
}
