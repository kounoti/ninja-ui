import { animateSafe, DURATION } from "@ninja-ui/core/shared/motion";

/**
 * 沈むボタン(手本の案)。
 *
 * 押している間は面が台座に沈み、離すと少し跳ねて戻る。
 * こちらは Lit を使わず、素のカスタム要素で書いている。
 * labs の作り方は自由、という見本を兼ねる。
 *
 * 見た目違い(variant 属性): ai(既定。藍)、shu(朱)、waku(紙の面に墨の枠)。
 * 処理は同じで、色と枠だけが違う。見た目違いの書き方の見本を兼ねる。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-block;
    inline-size: fit-content;
    --bg: var(--ninja-indigo, #26324f);
    --fg: var(--ninja-paper, #f3ecdf);
    --edge: var(--ninja-ink, #17161c);
    --depth: 5px;
  }
  :host([hidden]) { display: none; }

  /* 見た目違い。色の変数を差し替えるだけで、処理には触らない */
  :host([variant="shu"]) { --bg: var(--ninja-vermilion, #c8452c); }
  :host([variant="waku"]) { --bg: var(--ninja-paper, #f3ecdf); --fg: var(--ninja-ink, #17161c); }
  :host([variant="waku"]) .face { box-shadow: inset 0 0 0 2px var(--edge); }

  /* 台座。面が沈む分だけ、下に厚みを持たせる */
  button {
    all: unset;
    box-sizing: border-box;
    display: inline-block;
    padding-block-end: var(--depth);
    border-radius: 4px;
    background: var(--edge);
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  button:disabled { cursor: not-allowed; opacity: 0.5; }

  .face {
    display: block;
    padding: 0.8em 1.6em;
    border-radius: 4px;
    background: var(--bg);
    color: var(--fg);
    font: inherit;
    font-weight: 700;
    letter-spacing: 0.06em;
    transition: translate 70ms cubic-bezier(0.3, 0, 0.8, 0.15);
  }
  .pressed .face { translate: 0 var(--depth); }

  @media (prefers-reduced-motion: reduce) {
    .face { transition: none; }
  }
</style>
<button part="base" type="button"><span class="face" part="face"><slot></slot></span></button>
`;

export default class ButtonShizumu extends HTMLElement {
  static observedAttributes = ["disabled"];

  #button: HTMLButtonElement;
  #face: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#button = root.querySelector("button") as HTMLButtonElement;
    this.#face = root.querySelector(".face") as HTMLElement;

    this.#button.addEventListener("pointerdown", this.#press);
    for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"]) {
      this.#button.addEventListener(type, this.#release);
    }
    this.#button.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") this.#press();
    });
    this.#button.addEventListener("keyup", this.#release);
    this.#button.addEventListener("click", this.#onClick);
  }

  attributeChangedCallback(): void {
    this.#button.disabled = this.hasAttribute("disabled");
  }

  #press = (): void => {
    if (this.#button.disabled) return;
    this.#button.classList.add("pressed");
  };

  /** 離すと、沈んだ所から少し跳ねて戻る */
  #release = (): void => {
    if (!this.#button.classList.contains("pressed")) return;
    this.#button.classList.remove("pressed");
    animateSafe(
      this.#face,
      [
        { translate: "0 var(--depth)" },
        { translate: "0 -2px", offset: 0.45 },
        { translate: "0 1px", offset: 0.75 },
        { translate: "0 0" },
      ],
      { duration: DURATION.settle, easing: "ease-out" },
    );
  };

  /** フォームの中に置かれた時は、素の button と同じように送信・リセットする */
  #onClick = (): void => {
    const form = this.closest("form");
    if (!form) return;
    const type = this.getAttribute("type") ?? "submit";
    if (type === "submit") form.requestSubmit();
    else if (type === "reset") form.reset();
  };
}
