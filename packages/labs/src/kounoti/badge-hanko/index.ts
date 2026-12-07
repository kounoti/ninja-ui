import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 判子のバッジ(仮の案)。
 *
 * 画面に入ると、朱の判子がぽんと押される。カーソルを乗せると、もう一度押す。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; vertical-align: middle; margin-inline-start: 0.4em; }
  :host([hidden]) { display: none; }
  .stamp {
    display: inline-block;
    padding: 0.1em 0.6em;
    border: 2px solid var(--ninja-vermilion, #c8452c);
    border-radius: 3px;
    color: var(--ninja-vermilion, #c8452c);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1.5;
    rotate: -4deg;
  }
</style>
<span class="stamp" part="base"><slot></slot></span>
`;

export default class BadgeHanko extends HTMLElement {
  #stamp: HTMLElement;
  #watcher: IntersectionObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#stamp = root.querySelector(".stamp") as HTMLElement;
    this.addEventListener("pointerenter", this.#press);
  }

  connectedCallback(): void {
    if (typeof IntersectionObserver !== "function") return;
    this.#watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      this.#press();
      this.#watcher?.disconnect();
    });
    this.#watcher.observe(this);
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
  }

  /** 上から落ちてきて、少しつぶれて、止まる */
  #press = (): void => {
    animateSafe(
      this.#stamp,
      [
        { scale: 2.2, opacity: 0 },
        { scale: 0.88, opacity: 1, offset: 0.55 },
        { scale: 1.06, offset: 0.78 },
        { scale: 1, opacity: 1 },
      ],
      { duration: 340, easing: "ease-in" },
    );
  };
}
