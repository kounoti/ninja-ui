import { animateSafe, EASE } from "@ninja-ui/core/shared/motion";
import { KEMURI_CSS, kemuri } from "../kemuri-base";

/**
 * 煙玉のお知らせ(仮の案)。
 *
 * 閉じると、足元に煙玉が落ちて割れ、吹き出した煙に包まれて、晴れると消えている。
 * 「×」を押した時も、しばらくして自然に消える時も、同じように消える。`show()` と `hide()` でも動かせる。
 *
 * 中に `hidden` で出し入れする要素がある時は、それを包んで使う(mode: wrap)。
 * 元の要素が出たらお知らせを出し、隠れたら煙にする。出す時機は、元のページに任せる。
 *
 * 見た目違い(variant 属性): moku(既定。玉が割れて、煙が吹き出す)、pon(漫画風の白い丸)。
 * 処理は同じで、煙の描き方だけが違う(../kemuri-base.ts)。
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

  /* 包んで使う時。画面の下に浮かべ、元の要素の見た目は消して、お知らせの中身にする */
  :host([wrapping]) {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 20px;
    z-index: 10;
    pointer-events: none;
  }
  :host([wrapping]) .trigger { display: none; }
  :host([wrapping]) ::slotted(*) { all: unset !important; }

  .toast { position: relative; pointer-events: auto; }
  .toast[hidden] { display: none; }

  .body {
    display: flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.2em 0.3em 0.2em 1em;
    border: 2px solid var(--ink);
    border-radius: 3px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
  }

  button {
    all: unset;
    box-sizing: border-box;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  button:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  .close {
    display: grid;
    place-items: center;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border-radius: 50%;
    transition: scale 90ms ease-out;
  }
  .close:active { scale: 0.88; }
  .trigger {
    min-block-size: 2.75rem;
    padding: 0.6em 1.2em;
    border-radius: 4px;
    background: var(--ninja-indigo, #26324f);
    color: var(--paper);
  }
${KEMURI_CSS}
  @media (prefers-reduced-motion: reduce) {
    .close { transition: none; }
  }
</style>
<div class="place">
  <div class="toast" part="toast" hidden>
    <div class="body" part="body">
      <span role="status"><slot></slot></span>
      <button class="close" part="close" type="button" aria-label="閉じる">×</button>
    </div>
    <div class="smoke" aria-hidden="true"></div>
  </div>
</div>
<button class="trigger" part="trigger" type="button">お知らせを出す</button>
`;

const STAY_MS = 4000;

export default class ToastKemuri extends HTMLElement {
  #toast: HTMLElement;
  #body: HTMLElement;
  #smoke: HTMLElement;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #watcher: MutationObserver | null = null;
  #closing = false;
  #clear: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#toast = root.querySelector(".toast") as HTMLElement;
    this.#body = root.querySelector(".body") as HTMLElement;
    this.#smoke = root.querySelector(".smoke") as HTMLElement;
    root.querySelector(".trigger")?.addEventListener("click", () => this.show());
    root.querySelector(".close")?.addEventListener("click", () => this.hide());
    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);
  }

  disconnectedCallback(): void {
    clearTimeout(this.#timer);
    clearTimeout(this.#clear);
    this.#watcher?.disconnect();
  }

  /** 中に、出し入れされる要素が 1 つだけあれば、それに合わせて動く */
  #setup = (): void => {
    const given = this.firstElementChild as HTMLElement | null;
    if (this.#watcher || this.children.length !== 1 || !given?.hasAttribute("role")) return;
    this.setAttribute("wrapping", "");
    this.#watcher = new MutationObserver(() => {
      if (given.hasAttribute("hidden")) this.hide();
      else this.show(false);
    });
    this.#watcher.observe(given, { attributes: true, attributeFilter: ["hidden"] });
  };

  show(autoHide = true): void {
    clearTimeout(this.#timer);
    clearTimeout(this.#clear);
    this.#closing = false;
    for (const running of this.#body.getAnimations()) running.cancel();
    this.#toast.hidden = false;
    animateSafe(
      this.#body,
      [
        { scale: "0.9", opacity: 0 },
        { scale: "1", opacity: 1 },
      ],
      { duration: 200, easing: EASE.glide },
    );
    if (autoHide) this.#timer = setTimeout(() => this.hide(), STAY_MS);
  }

  /** 煙が中身を覆い切る時に、中身を消す。晴れると、何も残っていない */
  hide(): void {
    if (this.#toast.hidden || this.#closing) return;
    clearTimeout(this.#timer);
    const smoke = kemuri(this.#smoke, this);
    if (!smoke) {
      this.#toast.hidden = true;
      return;
    }
    this.#closing = true;
    animateSafe(
      this.#body,
      [
        { scale: "1", opacity: 1 },
        { scale: "0.8", opacity: 0 },
      ],
      {
        duration: smoke.peak * 0.3,
        delay: smoke.peak * 0.7,
        easing: "ease-in",
        fill: "forwards",
      },
    );
    this.#clear = setTimeout(() => {
      this.#closing = false;
      this.#toast.hidden = true;
      for (const running of this.#body.getAnimations()) running.cancel();
    }, smoke.clear);
  }
}
