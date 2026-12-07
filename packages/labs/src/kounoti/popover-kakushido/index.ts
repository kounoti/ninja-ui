import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 隠し戸のポップオーバー(仮の案)。
 *
 * 押すと、天井の隠し戸が、ぱたんと下へ開くように現れる。閉じる時は、上へ跳ね上がる。
 * 元の入れ物をそのまま残し、外側を包むだけ(mode: wrap)。
 *
 * 中の、押す所には `aria-controls` で中身の id を書いておく。
 * 出し入れは、中身の `hidden` で行う。ページ側が出し入れするなら、動きだけを足す。
 * ページ側が何もしない時は、この部品が自分で出し入れする。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; position: relative; }
  :host([hidden]) { display: none; }
</style>
<slot></slot>
`;

export default class PopoverKakushido extends HTMLElement {
  #opener: HTMLElement | null = null;
  #body: HTMLElement | null = null;
  #watcher: MutationObserver | null = null;
  #leaving: Animation | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
    document.removeEventListener("click", this.#onOutside);
  }

  #setup = (): void => {
    if (this.#watcher) return;
    const opener = this.querySelector<HTMLElement>("[aria-controls]");
    const id = opener?.getAttribute("aria-controls");
    const body = id ? this.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null;
    if (!opener || !body) return;
    this.#opener = opener;
    this.#body = body;
    body.style.transformOrigin = "50% 0";

    this.#watcher = new MutationObserver(() => {
      if (body.hasAttribute("hidden")) this.#playClose();
      else this.#playOpen();
    });
    this.#watcher.observe(body, { attributes: true, attributeFilter: ["hidden"] });

    // ページ側が出し入れしなかった時だけ、代わりに出し入れする。
    // 押す前の状態は、ページの処理より先に読む(capture)。後で読むと、ページが開いた物を閉じ直してしまう
    this.addEventListener(
      "click",
      (event) => {
        if (!event.composedPath().includes(opener)) return;
        const before = body.hasAttribute("hidden");
        setTimeout(() => {
          if (body.hasAttribute("hidden") === before) this.#toggle(before);
        });
      },
      { capture: true },
    );
    document.addEventListener("click", this.#onOutside);
    this.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || body.hasAttribute("hidden")) return;
      setTimeout(() => {
        if (body.hasAttribute("hidden")) return;
        this.#toggle(false);
        opener.focus();
      });
    });
  };

  #onOutside = (event: Event): void => {
    const body = this.#body;
    if (!body || body.hasAttribute("hidden") || event.composedPath().includes(this)) return;
    setTimeout(() => {
      if (!body.hasAttribute("hidden")) this.#toggle(false);
    });
  };

  #toggle(open: boolean): void {
    this.#body?.toggleAttribute("hidden", !open);
    this.#opener?.setAttribute("aria-expanded", String(open));
  }

  /** 上の辺を軸に、下へぱたんと開く。行き過ぎて、少し揺れて止まる */
  #playOpen(): void {
    const body = this.#body;
    if (!body) return;
    this.#leaving?.cancel();
    body.style.removeProperty("display");
    animateSafe(
      body,
      [
        { transform: "perspective(500px) rotateX(-88deg)", opacity: 0 },
        { transform: "perspective(500px) rotateX(14deg)", opacity: 1, offset: 0.55 },
        { transform: "perspective(500px) rotateX(-6deg)", offset: 0.8 },
        { transform: "perspective(500px) rotateX(0deg)", opacity: 1 },
      ],
      { duration: 380, easing: "ease-out" },
    );
  }

  /** 消える動きの間だけ、元の要素を見せたままにする */
  #playClose(): void {
    const body = this.#body;
    if (!body) return;
    body.style.display = "block";
    const out = animateSafe(
      body,
      [
        { transform: "perspective(500px) rotateX(0deg)", opacity: 1 },
        { transform: "perspective(500px) rotateX(-88deg)", opacity: 0 },
      ],
      { duration: 180, easing: "ease-in" },
    );
    if (!out) {
      body.style.removeProperty("display");
      return;
    }
    this.#leaving = out;
    out.addEventListener("finish", () => body.style.removeProperty("display"));
  }
}
