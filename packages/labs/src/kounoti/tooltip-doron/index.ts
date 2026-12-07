import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * ドロンのツールチップ(仮の案)。
 *
 * 印に触れると、煙がぽんと上がって、説明が現れる。離すと、すっと消える。
 * 中身が説明の文になる。カーソルを乗せる、キーボードで移る、指で押す、のどれでも出る。
 * `data-hint` がある時は、それが説明になり、中身は印(押す所)の文字になる。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: inline-block;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
  }
  :host([hidden]) { display: none; }

  button {
    all: unset;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: help;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }

  .tip {
    position: absolute;
    inset-block-end: calc(100% + 10px);
    inset-inline-start: 50%;
    translate: -50% 0;
    inline-size: max-content;
    max-inline-size: 14rem;
    padding: 0.4em 0.8em;
    border-radius: 4px;
    background: var(--ink);
    color: var(--paper);
    font-size: 0.875rem;
    visibility: hidden;
    transform-origin: 50% 100%;
    pointer-events: none;
  }
  .tip.on { visibility: visible; }

  /* 煙。出る瞬間だけ見える */
  .puff {
    position: absolute;
    inset-block-end: 100%;
    inset-inline-start: 50%;
    inline-size: 18px;
    block-size: 18px;
    margin-inline-start: -9px;
    border-radius: 50%;
    background: rgb(120 120 128 / 70%);
    opacity: 0;
    pointer-events: none;
  }
</style>
<button part="trigger" type="button" aria-describedby="tip" aria-label="説明">?</button>
<span class="puff" aria-hidden="true"></span>
<span class="puff" aria-hidden="true"></span>
<span class="puff" aria-hidden="true"></span>
<span class="tip" part="tip" id="tip" role="tooltip"><slot></slot></span>
`;

const PUFF_TO = ["-26px -8px", "0 -22px", "26px -8px"];

export default class TooltipDoron extends HTMLElement {
  #tip: HTMLElement;
  #puffs: HTMLElement[];

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#tip = root.querySelector(".tip") as HTMLElement;
    this.#puffs = Array.from(root.querySelectorAll<HTMLElement>(".puff"));
    const trigger = root.querySelector("button") as HTMLButtonElement;

    trigger.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") this.#show();
    });
    trigger.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") this.#hide();
    });
    trigger.addEventListener("focus", this.#show);
    trigger.addEventListener("blur", this.#hide);
    // 指で押した時は、押すたびに出したり消したりする
    trigger.addEventListener("click", () => {
      if (this.#tip.classList.contains("on")) this.#hide();
      else this.#show();
    });
    this.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.#hide();
    });
  }

  connectedCallback(): void {
    const hint = this.dataset.hint;
    if (!hint) return;
    const root = this.shadowRoot as ShadowRoot;
    const trigger = root.querySelector("button") as HTMLButtonElement;
    const slot = root.querySelector("slot") as HTMLSlotElement;
    // 中身を印の側に移し、説明は属性から入れる
    trigger.replaceChildren(slot);
    this.#tip.textContent = hint;
    const label = this.getAttribute("aria-label");
    if (label) trigger.setAttribute("aria-label", label);
    this.removeAttribute("aria-label");
    this.removeAttribute("tabindex");
  }

  #show = (): void => {
    if (this.#tip.classList.contains("on")) return;
    this.#tip.classList.add("on");
    animateSafe(
      this.#tip,
      [
        { scale: 0.5, opacity: 0, filter: "blur(6px)" },
        { scale: 1.06, opacity: 1, filter: "blur(0)", offset: 0.7 },
        { scale: 1, opacity: 1, filter: "blur(0)" },
      ],
      { duration: 300, easing: "ease-out" },
    );
    this.#puffs.forEach((puff, i) => {
      animateSafe(
        puff,
        [
          { translate: "0 0", scale: 0.4, opacity: 0.8 },
          { translate: PUFF_TO[i] ?? "0 -20px", scale: 1.8, opacity: 0 },
        ],
        { duration: 420, easing: "ease-out" },
      );
    });
  };

  #hide = (): void => {
    this.#tip.classList.remove("on");
  };
}
