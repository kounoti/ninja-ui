import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 墨が走るフォーム(仮の案)。
 *
 * 入力欄に入ると、その下に筆の線がすっと引かれる。次の欄へ移ると、線も付いてくる。
 * 元のフォームはそのまま残し、外側を包むだけ(mode: wrap)。送信の働きには手を入れない。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: block; position: relative; }
  :host([hidden]) { display: none; }

  /* 筆の線。左から右へ、覆いを外すように現れる */
  .stroke {
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: 0;
    block-size: 5px;
    border-radius: 40% 60% 70% 30% / 100% 60% 100% 40%;
    background: var(--ninja-vermilion, #c8452c);
    pointer-events: none;
    opacity: 0;
    transition: opacity 160ms;
  }
  .stroke.on { opacity: 1; }
</style>
<slot></slot>
<span class="stroke" part="stroke" aria-hidden="true"></span>
`;

const FIELDS = "input, textarea, select";

export default class FormSumi extends HTMLElement {
  #stroke: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#stroke = root.querySelector(".stroke") as HTMLElement;

    this.addEventListener("focusin", this.#onFocus);
    this.addEventListener("focusout", () => this.#stroke.classList.remove("on"));
  }

  /** 入った欄の真下に線を置き、左から右へ引く */
  #onFocus = (event: FocusEvent): void => {
    const field = event.target as Element | null;
    if (!field?.matches(FIELDS)) return;

    const host = this.getBoundingClientRect();
    const rect = field.getBoundingClientRect();
    this.#stroke.style.translate = `${rect.left - host.left}px ${rect.bottom - host.top + 2}px`;
    this.#stroke.style.inlineSize = `${rect.width}px`;
    this.#stroke.classList.add("on");

    animateSafe(this.#stroke, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
      duration: 380,
      easing: "cubic-bezier(0.3, 0, 0.2, 1)",
    });
  };
}
