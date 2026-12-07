import { animateSafe, DURATION } from "@ninja-ui/core/shared/motion";

/**
 * 巻物のお知らせ(仮の案)。
 *
 * 和風の巻物は片側の軒と紙が左右に広がる物ではなく、軸に巻かれた紙を
 * 片側から引き出して開く。紙面には唐草風の緑文様を添える。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: grid;
    justify-items: center;
    --paper: var(--ninja-paper, #f4ecd5);
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  :host([wrapping]) {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 20px;
    z-index: 30;
    pointer-events: none;
  }
  :host([wrapping]) .trigger { display: none; }
  :host([wrapping]) ::slotted(*) { all: unset !important; }

  .stage {
    min-block-size: 4.2rem;
    display: grid;
    place-items: center;
  }

  .scroll {
    position: relative;
    display: grid;
    grid-template-columns: 0.82rem minmax(6rem, 1fr);
    align-items: stretch;
    inline-size: min(21rem, calc(100vw - 3rem));
    min-block-size: 3.8rem;
    transform-origin: 0 50%;
    filter:
      drop-shadow(0 10px 14px rgb(23 22 28 / 24%))
      drop-shadow(0 2px 2px rgb(23 22 28 / 18%));
  }
  .scroll[hidden] { display: none; }

  .rod {
    position: relative;
    z-index: 3;
    inline-size: 0.82rem;
    border: 1px solid #22150d;
    border-radius: 0.5rem;
    box-shadow:
      inset 0.14rem 0 0 rgb(255 225 145 / 28%),
      inset -0.14rem 0 0 rgb(75 38 14 / 28%),
      0.18rem 0 0.28rem rgb(23 22 28 / 20%);
    background:
      linear-gradient(90deg,
        #5b3a1c 0,
        #bd8a43 18%,
        #edca7a 48%,
        #9a682f 72%,
        #4a3018 100%);
  }
  .rod::before,
  .rod::after {
    content: "";
    position: absolute;
    inset-inline: -0.35rem;
    block-size: 0.48rem;
    border: 1px solid #22150d;
    border-radius: 50%;
    box-shadow: inset 0 0.12rem 0.12rem rgb(255 232 168 / 30%);
    background: linear-gradient(90deg, #513516, #d1a85e, #513516);
  }
  .rod::before { inset-block-start: -0.26rem; }
  .rod::after { inset-block-end: -0.26rem; }

  .sheet {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    min-block-size: 3.8rem;
    padding: 0.72em 1.15em;
    overflow: hidden;
    border-block: 1px solid rgb(23 22 28 / 55%);
    border-inline-end: 1px solid rgb(23 22 28 / 24%);
    border-start-end-radius: 0.16rem;
    border-end-end-radius: 0.16rem;
    background:
      radial-gradient(circle at 12px 12px, transparent 4px, rgb(38 89 58 / 12%) 4.5px 5.5px, transparent 6px),
      radial-gradient(circle at 12px 12px, rgb(38 89 58 / 9%) 0 2px, transparent 2.5px),
      repeating-linear-gradient(45deg, transparent 0 15px, rgb(38 89 58 / 7%) 15px 16px, transparent 16px 30px),
      linear-gradient(90deg,
        rgb(38 89 58 / 14%) 0,
        rgb(255 255 255 / 18%) 8%,
        transparent 24% 78%,
        rgb(38 89 58 / 10%) 100%),
      linear-gradient(135deg, #ede6c9 0%, #f7f0d8 48%, #e5dcb7 100%);
    background-size: 24px 24px, 24px 24px, 30px 30px, auto, auto;
    color: var(--ink);
    font-weight: 700;
    line-height: 1.45;
    text-align: center;
    text-shadow: 0 1px 0 rgb(255 255 255 / 70%);
    transform-origin: 0 50%;
  }
  .sheet::before {
    content: "";
    position: absolute;
    inset-block: 0.32rem;
    inset-inline-start: 0.18rem;
    inline-size: 0.12rem;
    border-inline-end: 1px solid rgb(38 89 58 / 25%);
  }

  .trigger {
    all: unset;
    box-sizing: border-box;
    min-block-size: 2.75rem;
    padding: 0.6em 1.2em;
    border: 1px solid var(--ink);
    border-radius: 4px;
    background: var(--ninja-indigo, #26324f);
    color: var(--ninja-paper, #f3ecdf);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  .trigger:focus-visible {
    outline: 3px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    .scroll { filter: none; }
  }
</style>
<div class="stage">
  <div class="scroll" part="toast" role="status" hidden>
    <span class="rod" aria-hidden="true"></span>
    <div class="sheet"><slot></slot></div>
  </div>
</div>
<button class="trigger" part="trigger" type="button">巻物を開く</button>
`;

const STAY_MS = 4200;

export default class ToastMakimono extends HTMLElement {
  #scroll: HTMLElement;
  #sheet: HTMLElement;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #watcher: MutationObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#scroll = root.querySelector(".scroll") as HTMLElement;
    this.#sheet = root.querySelector(".sheet") as HTMLElement;
    root.querySelector(".trigger")?.addEventListener("click", () => this.show());
    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);
  }

  disconnectedCallback(): void {
    clearTimeout(this.#timer);
    this.#watcher?.disconnect();
  }

  #setup = (): void => {
    const given = this.firstElementChild as HTMLElement | null;
    if (this.#watcher || this.children.length !== 1 || !given) return;

    this.setAttribute("wrapping", "");
    this.#watcher = new MutationObserver(() => {
      if (given.hasAttribute("hidden")) this.hide();
      else this.show(false);
    });
    this.#watcher.observe(given, { attributes: true, attributeFilter: ["hidden"] });

    if (!given.hasAttribute("hidden")) this.show(false);
  };

  /** 軸の右側へ紙を引き伸ばす。最初から全幅にするのではなく、途中が見える */
  show(autoHide = true): void {
    clearTimeout(this.#timer);
    this.#scroll.hidden = false;

    animateSafe(
      this.#scroll,
      [
        { transform: "translateX(-4px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1, offset: 0.18 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 180, easing: "linear" },
    );

    animateSafe(
      this.#sheet,
      [
        { clipPath: "inset(0 100% 0 0)", opacity: 0.72 },
        { clipPath: "inset(0 82% 0 0)", opacity: 0.9, offset: 0.18 },
        { clipPath: "inset(0 58% 0 0)", opacity: 1, offset: 0.42 },
        { clipPath: "inset(0 28% 0 0)", opacity: 1, offset: 0.68 },
        { clipPath: "inset(0)", opacity: 1 },
      ],
      { duration: DURATION.travel * 1.35, easing: "cubic-bezier(0.16, 0.76, 0.25, 1)" },
    );

    if (autoHide) this.#timer = setTimeout(() => this.hide(), STAY_MS);
  }

  /** 紙を右から左へ巻き戻して、最後に軸だけ残す */
  hide(): void {
    clearTimeout(this.#timer);

    const out = animateSafe(
      this.#sheet,
      [
        { clipPath: "inset(0)", opacity: 1 },
        { clipPath: "inset(0 28% 0 0)", opacity: 1, offset: 0.32 },
        { clipPath: "inset(0 82% 0 0)", opacity: 0.9, offset: 0.72 },
        { clipPath: "inset(0 100% 0 0)", opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(0.55, 0, 0.85, 0.35)" },
    );

    if (!out) {
      this.#scroll.hidden = true;
      return;
    }
    out.addEventListener("finish", () => {
      this.#scroll.hidden = true;
    });
  }
}
