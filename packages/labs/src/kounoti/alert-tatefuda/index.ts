import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 立て札のお知らせ(仮の案)。
 *
 * 上から立て札がばたんと降りてきて、少し揺れて止まる。× を押すと、跳ね上がって消える。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    perspective: 700px;
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  .board {
    display: flex;
    align-items: center;
    gap: 0.8em;
    padding: 0.5em 0.6em 0.5em 1.2em;
    border-block-end: 3px solid var(--ink);
    background:
      repeating-linear-gradient(90deg, #0000 0 46px, rgb(23 22 28 / 6%) 46px 48px),
      #e6d3ae;
    color: var(--ink);
    font-weight: 700;
    transform-origin: 50% 0;
  }
  .text { flex: 1; }

  button {
    all: unset;
    box-sizing: border-box;
    flex: none;
    display: grid;
    place-items: center;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border-radius: 4px;
    font-size: 1.2em;
    cursor: pointer;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: -4px;
  }
</style>
<div class="board" part="base">
  <span class="text"><slot></slot></span>
  <button type="button" aria-label="お知らせを閉じる">×</button>
</div>
`;

export default class AlertTatefuda extends HTMLElement {
  #board: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#board = root.querySelector(".board") as HTMLElement;
    root.querySelector("button")?.addEventListener("click", this.#close);
  }

  connectedCallback(): void {
    animateSafe(
      this.#board,
      [
        { transform: "rotateX(-92deg)" },
        { transform: "rotateX(14deg)", offset: 0.55 },
        { transform: "rotateX(-7deg)", offset: 0.78 },
        { transform: "rotateX(0deg)" },
      ],
      { duration: 620, delay: 250, easing: "ease-out", fill: "backwards" },
    );
  }

  #close = (): void => {
    const out = animateSafe(
      this.#board,
      [{ transform: "rotateX(0deg)" }, { transform: "rotateX(-92deg)" }],
      { duration: 240, easing: "ease-in" },
    );
    if (!out) {
      this.hidden = true;
      return;
    }
    out.addEventListener("finish", () => {
      this.hidden = true;
    });
  };
}
