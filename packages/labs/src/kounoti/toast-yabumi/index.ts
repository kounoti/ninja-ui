import { animateSafe, DURATION } from "@ninja-ui/core/shared/motion";

/**
 * 矢文のお知らせ(仮の案)。
 *
 * 斜め上から矢が飛んできて、とん、と刺さる。刺さった矢に文が結んである。
 * しばらくすると、すっと消える。`show()` を呼んでも出せる。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: grid;
    justify-items: center;
    gap: 0.9rem;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
  }
  :host([hidden]) { display: none; }

  .place { min-block-size: 3.4rem; display: grid; align-items: end; }

  .toast {
    position: relative;
    padding: 0.6em 1em 0.6em 2.4em;
    border: 2px solid var(--ink);
    border-radius: 3px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    transform-origin: 1em 50%;
  }
  .toast[hidden] { display: none; }

  /* 矢。左の端に刺さっている */
  .arrow {
    position: absolute;
    inset-inline-start: -1.6em;
    inset-block-start: calc(50% - 1.5px);
    inline-size: 3.2em;
    block-size: 3px;
    background: var(--ink);
    rotate: -24deg;
    transform-origin: 100% 50%;
  }
  .arrow::before {
    content: "";
    position: absolute;
    inset-inline-start: -2px;
    inset-block-start: -5px;
    inline-size: 0.9em;
    block-size: 13px;
    background: var(--ninja-vermilion, #c8452c);
    clip-path: polygon(0 0, 100% 38%, 100% 62%, 0 100%, 28% 50%);
  }

  button {
    all: unset;
    box-sizing: border-box;
    min-block-size: 2.75rem;
    padding: 0.6em 1.2em;
    border-radius: 4px;
    background: var(--ninja-indigo, #26324f);
    color: var(--paper);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
</style>
<div class="place">
  <div class="toast" part="toast" role="status" hidden>
    <span class="arrow" aria-hidden="true"></span>
    <slot></slot>
  </div>
</div>
<button part="trigger" type="button">お知らせを出す</button>
`;

const STAY_MS = 2800;

export default class ToastYabumi extends HTMLElement {
  #toast: HTMLElement;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#toast = root.querySelector(".toast") as HTMLElement;
    root.querySelector("button")?.addEventListener("click", () => this.show());
  }

  disconnectedCallback(): void {
    clearTimeout(this.#timer);
  }

  /** 飛んできて刺さり、少し揺れて止まる */
  show(): void {
    clearTimeout(this.#timer);
    this.#toast.hidden = false;
    animateSafe(
      this.#toast,
      [
        { translate: "70px -46px", rotate: "-14deg", opacity: 0 },
        { translate: "0 0", rotate: "5deg", opacity: 1, offset: 0.32 },
        { rotate: "-3deg", offset: 0.55 },
        { rotate: "1.5deg", offset: 0.78 },
        { translate: "0 0", rotate: "0deg", opacity: 1 },
      ],
      { duration: DURATION.travel, easing: "ease-out" },
    );
    this.#timer = setTimeout(() => this.#hide(), STAY_MS);
  }

  #hide(): void {
    const out = animateSafe(this.#toast, [{ opacity: 1 }, { opacity: 0, translate: "0 -8px" }], {
      duration: 220,
      easing: "ease-in",
    });
    if (!out) {
      this.#toast.hidden = true;
      return;
    }
    out.addEventListener("finish", () => {
      this.#toast.hidden = true;
    });
  }
}
