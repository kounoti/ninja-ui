import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 襖のカルーセル(仮の案)。
 *
 * 切り替えるたびに、左右の襖がぴしゃりと閉まり、開くと次の 1 枚になっている。
 * 中の <li> を 1 枚ずつの中身として読む(<li style="--tone: 色"> があれば、その色を地にする)。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    --paper: var(--ninja-paper, #f3ecdf);
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  /* 幅の上限は中で持つ。置いたページの指定に負けないようにするため */
  .box { max-inline-size: 32rem; }

  .frame {
    position: relative;
    overflow: hidden;
    aspect-ratio: 16 / 9;
    border: 3px solid var(--ink);
    border-radius: 3px;
    background: var(--tone, #9fb0b8);
    touch-action: pan-y;
  }
  .label {
    position: absolute;
    inset: auto 0 0 0;
    padding: 0.6em 0.9em;
    background: rgb(23 22 28 / 62%);
    color: #fff;
    font-weight: 700;
  }

  /* 襖。閉じている時だけ見える */
  .door {
    position: absolute;
    inset-block: 0;
    inline-size: 50%;
    box-sizing: border-box;
    border: 3px solid var(--ink);
    background:
      linear-gradient(90deg, #0000 calc(50% - 1px), rgb(23 22 28 / 25%) 0 calc(50% + 1px), #0000 0),
      var(--paper);
  }
  .door::after {
    content: "";
    position: absolute;
    inset-block-start: calc(50% - 7px);
    inline-size: 14px;
    block-size: 14px;
    border: 2px solid var(--ink);
    border-radius: 50%;
    box-sizing: border-box;
  }
  .left { inset-inline-start: 0; translate: -101% 0; }
  .left::after { inset-inline-end: 8px; }
  .right { inset-inline-end: 0; translate: 101% 0; }
  .right::after { inset-inline-start: 8px; }

  .nav {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    margin-block-start: 0.6rem;
  }
  button {
    all: unset;
    box-sizing: border-box;
    min-inline-size: 2.75rem;
    min-block-size: 2.75rem;
    border-radius: 4px;
    background: var(--ink);
    color: var(--paper);
    font: inherit;
    font-weight: 700;
    text-align: center;
    cursor: pointer;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  .count { min-inline-size: 3.5em; text-align: center; font-variant-numeric: tabular-nums; }
</style>
<div class="box">
<div class="frame" part="frame">
  <div class="label" part="label" aria-live="polite"></div>
  <div class="door left" aria-hidden="true"></div>
  <div class="door right" aria-hidden="true"></div>
</div>
<div class="nav">
  <button class="prev" type="button" aria-label="前へ">←</button>
  <span class="count" aria-hidden="true"></span>
  <button class="next" type="button" aria-label="次へ">→</button>
</div>
</div>
`;

const FALLBACK_TONES = ["#9fb0b8", "#b7ab8f", "#8f9f86", "#a58f9a"];
const SHUT_MS = 230;

interface Slide {
  text: string;
  tone: string;
}

export default class CarouselFusuma extends HTMLElement {
  #frame: HTMLElement;
  #label: HTMLElement;
  #count: HTMLElement;
  #left: HTMLElement;
  #right: HTMLElement;
  #slides: Slide[] = [];
  #index = 0;
  #busy = false;
  #downX: number | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#frame = root.querySelector(".frame") as HTMLElement;
    this.#label = root.querySelector(".label") as HTMLElement;
    this.#count = root.querySelector(".count") as HTMLElement;
    this.#left = root.querySelector(".left") as HTMLElement;
    this.#right = root.querySelector(".right") as HTMLElement;

    root.querySelector(".prev")?.addEventListener("click", () => this.#go(-1));
    root.querySelector(".next")?.addEventListener("click", () => this.#go(1));

    this.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") this.#go(-1);
      if (event.key === "ArrowRight") this.#go(1);
    });

    // 横に払っても切り替わる
    this.#frame.addEventListener("pointerdown", (event) => {
      this.#downX = event.clientX;
    });
    this.#frame.addEventListener("pointerup", (event) => {
      if (this.#downX === null) return;
      const moved = event.clientX - this.#downX;
      this.#downX = null;
      if (Math.abs(moved) > 40) this.#go(moved < 0 ? 1 : -1);
    });
  }

  connectedCallback(): void {
    this.#slides = Array.from(this.querySelectorAll("li")).map((li, i) => ({
      text: li.textContent?.trim() ?? "",
      tone: li.style.getPropertyValue("--tone").trim() || (FALLBACK_TONES[i % 4] ?? "#9fb0b8"),
    }));
    this.#show();
  }

  #show(): void {
    const slide = this.#slides[this.#index];
    if (!slide) return;
    this.#frame.style.setProperty("--tone", slide.tone);
    this.#label.textContent = slide.text;
    this.#count.textContent = `${this.#index + 1} / ${this.#slides.length}`;
  }

  /** 襖を閉め、中身を替えてから、開ける */
  #go(direction: number): void {
    const total = this.#slides.length;
    if (total < 2 || this.#busy) return;
    this.#index = (this.#index + direction + total) % total;

    const shut = (door: HTMLElement, from: string): Animation | null =>
      animateSafe(
        door,
        [
          { translate: `${from} 0` },
          { translate: "0 0", offset: 0.42 },
          { translate: "0 0", offset: 0.58 },
          { translate: `${from} 0` },
        ],
        { duration: SHUT_MS * 2.4, easing: "ease-in-out" },
      );

    const left = shut(this.#left, "-101%");
    shut(this.#right, "101%");
    if (!left) {
      this.#show();
      return;
    }
    this.#busy = true;
    setTimeout(() => this.#show(), SHUT_MS * 1.2);
    left.addEventListener("finish", () => {
      this.#busy = false;
    });
  }
}
