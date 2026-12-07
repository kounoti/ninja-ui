import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 引き戸のドロワー(仮の案)。
 *
 * 板が、引き戸のように横からすっと滑って出て、戸当たりで、とん、と止まる。
 * 後ろは薄暗くなる。薄暗い所を押すと閉じる。
 * 元の板をそのまま残し、外側を包むだけ(mode: wrap)。
 *
 * 出し入れは、板の `hidden` で行う。ページ側に、板の id を `aria-controls` に持つ
 * ボタンがあれば、開閉はページに任せて、動きだけを足す。
 * 無ければ、この部品が「開く」ボタンを出して、自分で開閉する
 * (閉じるボタンには `data-close` を付けておく)。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: contents; }
  :host([hidden]) { display: none; }

  .shade {
    position: fixed;
    inset: 0;
    z-index: 19;
    background: rgb(23 22 28 / 45%);
    opacity: 0;
    visibility: hidden;
    transition: opacity 220ms, visibility 0s 220ms;
  }
  .shade.on { opacity: 1; visibility: visible; transition-delay: 0s; }

  .opener {
    all: unset;
    box-sizing: border-box;
    min-block-size: 2.75rem;
    padding: 0.6em 1.2em;
    border-radius: 4px;
    background: var(--ninja-indigo, #26324f);
    color: var(--ninja-paper, #f3ecdf);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  /* all: unset は hidden の既定の非表示も消すので、書き戻す */
  .opener[hidden] { display: none; }
  .opener:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    .shade { transition: none; }
  }
</style>
<button class="opener" part="opener" type="button" hidden>開く</button>
<div class="shade" part="shade"></div>
<slot></slot>
`;

export default class DrawerHikido extends HTMLElement {
  #shade: HTMLElement;
  #opener: HTMLButtonElement;
  #panel: HTMLElement | null = null;
  #own = false;
  #watcher: MutationObserver | null = null;
  #leaving: Animation | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#shade = root.querySelector(".shade") as HTMLElement;
    this.#opener = root.querySelector(".opener") as HTMLButtonElement;
    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);

    this.#opener.addEventListener("click", () => this.#setOwn(true));
    this.#shade.addEventListener("click", this.#requestClose);
    this.addEventListener("click", (event) => {
      if (this.#own && (event.target as Element).closest("[data-close]")) this.#setOwn(false);
    });
    this.addEventListener("keydown", (event) => {
      if (this.#own && event.key === "Escape") this.#setOwn(false);
    });
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
  }

  #setup = (): void => {
    const panel = this.firstElementChild as HTMLElement | null;
    if (this.#watcher || !panel) return;
    this.#panel = panel;

    // ページ側に、この板を開くボタンがあるか。無ければ、自分で開閉する
    const scope = this.getRootNode() as Document | ShadowRoot;
    const outside = panel.id
      ? scope.querySelector(`[aria-controls="${CSS.escape(panel.id)}"]`)
      : null;
    this.#own = !outside;
    this.#opener.hidden = !this.#own;

    this.#watcher = new MutationObserver(() => {
      if (panel.hasAttribute("hidden")) this.#playClose();
      else this.#playOpen();
    });
    this.#watcher.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  };

  #setOwn(open: boolean): void {
    const panel = this.#panel;
    if (!panel) return;
    panel.toggleAttribute("hidden", !open);
    if (open) panel.querySelector<HTMLElement>("[data-close]")?.focus();
    else this.#opener.focus();
  }

  /** 薄暗い所を押した時。ページが開閉しているなら、ページの閉じるボタンを押す */
  #requestClose = (): void => {
    if (this.#own) this.#setOwn(false);
    else this.#panel?.querySelector<HTMLElement>("[data-close]")?.click();
  };

  /** 横から滑って出て、少し行き過ぎて、戸当たりで止まる */
  #playOpen(): void {
    const panel = this.#panel;
    if (!panel) return;
    this.#leaving?.cancel();
    panel.style.removeProperty("display");
    this.#shade.classList.add("on");
    animateSafe(
      panel,
      [
        { translate: "100% 0" },
        { translate: "-12px 0", offset: 0.68 },
        { translate: "5px 0", offset: 0.86 },
        { translate: "0 0" },
      ],
      { duration: 460, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
    );
  }

  /** 消える動きの間だけ、元の板を見せたままにする */
  #playClose(): void {
    const panel = this.#panel;
    if (!panel) return;
    this.#shade.classList.remove("on");
    panel.style.display = "block";
    const out = animateSafe(panel, [{ translate: "0 0" }, { translate: "100% 0" }], {
      duration: 240,
      easing: "ease-in",
    });
    if (!out) {
      panel.style.removeProperty("display");
      return;
    }
    this.#leaving = out;
    out.addEventListener("finish", () => panel.style.removeProperty("display"));
  }
}
