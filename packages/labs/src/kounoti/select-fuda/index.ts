import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 木札のセレクト(仮の案)。
 *
 * 押すと、選べる物が木札になって、上から 1 枚ずつ、かたんと下りてくる。
 * 元の <select> はそのまま残し、外側を包むだけ(mode: wrap)。
 * 選んだ値は元の <select> に入れるので、フォームの送信はそのまま働く。
 *
 * キーボード: 上下で動かし、Enter か Space で決め、Esc で閉じる。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    position: relative;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
  }
  :host([hidden]) { display: none; }

  /* 元の select は見えなくするが、値を持つ役は続けてもらう */
  ::slotted(select) {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }

  .face {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    inline-size: 100%;
    min-block-size: 2.75rem;
    padding: 0.5em 0.9em;
    border: 2px solid var(--ink);
    border-radius: 4px;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  .face:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
  .mark {
    flex: none;
    inline-size: 0.55em;
    block-size: 0.55em;
    border-inline-end: 2px solid currentColor;
    border-block-end: 2px solid currentColor;
    rotate: 45deg;
    translate: 0 -2px;
    transition: rotate 200ms;
  }
  .face[aria-expanded="true"] .mark { rotate: 225deg; translate: 0 2px; }

  .list {
    position: absolute;
    z-index: 5;
    inset-inline: 0;
    inset-block-start: calc(100% + 6px);
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .list[hidden] { display: none; }

  /* 木札。左に、ひもを通す穴がある */
  li {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    min-block-size: 2.75rem;
    padding: 0.4em 0.9em 0.4em 2.1em;
    border: 2px solid var(--ink);
    border-radius: 3px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    box-shadow: 0 3px 0 var(--ink);
    transform-origin: 1.1em 0;
    cursor: pointer;
  }
  li::before {
    content: "";
    position: absolute;
    inset-inline-start: 0.75em;
    inline-size: 0.6em;
    block-size: 0.6em;
    border: 2px solid var(--ink);
    border-radius: 50%;
    box-sizing: border-box;
  }
  li.active { background: var(--ink); color: var(--paper); }
  li.active::before { border-color: var(--paper); }
  li[aria-selected="true"]::before { background: var(--ninja-vermilion, #c8452c); }

  @media (prefers-reduced-motion: reduce) {
    .mark { transition: none; }
  }
</style>
<button class="face" part="face" type="button" role="combobox" aria-haspopup="listbox"
  aria-expanded="false" aria-controls="list">
  <span class="value"></span>
  <span class="mark" aria-hidden="true"></span>
</button>
<ul class="list" part="list" id="list" role="listbox" hidden></ul>
<slot></slot>
`;

export default class SelectFuda extends HTMLElement {
  #face: HTMLButtonElement;
  #value: HTMLElement;
  #list: HTMLElement;
  #select: HTMLSelectElement | null = null;
  #active = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#face = root.querySelector(".face") as HTMLButtonElement;
    this.#value = root.querySelector(".value") as HTMLElement;
    this.#list = root.querySelector(".list") as HTMLElement;

    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);
    // キーボードで押した時は keydown の側で扱うので、ここは指とマウスだけ
    this.#face.addEventListener("click", (event) => {
      if (event.detail === 0) return;
      if (this.#isOpen()) this.#close();
      else this.#open();
    });
    this.#face.addEventListener("keydown", this.#onKey);
    this.#list.addEventListener("click", (event) => {
      const item = (event.target as Element).closest("li");
      if (item) this.#choose(Number(item.dataset.index));
    });
    this.#list.addEventListener("pointermove", (event) => {
      const item = (event.target as Element).closest("li");
      if (item) this.#setActive(Number(item.dataset.index));
    });
  }

  disconnectedCallback(): void {
    document.removeEventListener("pointerdown", this.#onOutside);
  }

  #setup = (): void => {
    const given = this.querySelector("select");
    if (!given || given === this.#select) return;
    this.#select = given;
    // ラベルを押した時は元の select に焦点が来るので、見えている側へ回す
    given.tabIndex = -1;
    given.addEventListener("focus", () => this.#face.focus());
    given.addEventListener("change", () => this.#sync());

    this.#list.replaceChildren(
      ...Array.from(given.options, (option, i) => {
        const item = document.createElement("li");
        item.id = `option-${i}`;
        item.dataset.index = String(i);
        item.setAttribute("role", "option");
        item.textContent = option.textContent;
        return item;
      }),
    );
    this.#sync();
  };

  /** 元の select の値を、見えている側に写す */
  #sync(): void {
    const select = this.#select;
    if (!select) return;
    const text = select.selectedOptions[0]?.textContent ?? "";
    this.#value.textContent = text;
    const label = select.labels?.[0]?.textContent?.trim();
    this.#face.setAttribute("aria-label", label ? `${label}: ${text}` : text);
    Array.from(this.#list.children).forEach((item, i) => {
      item.setAttribute("aria-selected", String(i === select.selectedIndex));
    });
  }

  #isOpen(): boolean {
    return !this.#list.hidden;
  }

  #open(): void {
    if (!this.#select) return;
    this.#list.hidden = false;
    this.#face.setAttribute("aria-expanded", "true");
    this.#setActive(Math.max(0, this.#select.selectedIndex));
    document.addEventListener("pointerdown", this.#onOutside);
    // 札が上から順に下りて、少し揺れて止まる
    Array.from(this.#list.children).forEach((item, i) => {
      animateSafe(
        item,
        [
          { translate: "0 -26px", rotate: "-7deg", opacity: 0 },
          { translate: "0 0", rotate: "4deg", opacity: 1, offset: 0.55 },
          { rotate: "-2deg", offset: 0.8 },
          { translate: "0 0", rotate: "0deg", opacity: 1 },
        ],
        { duration: 340, delay: i * 45, easing: "ease-out", fill: "backwards" },
      );
    });
  }

  #close(): void {
    this.#list.hidden = true;
    this.#face.setAttribute("aria-expanded", "false");
    this.#face.removeAttribute("aria-activedescendant");
    document.removeEventListener("pointerdown", this.#onOutside);
  }

  #setActive(index: number): void {
    const count = this.#list.children.length;
    if (count === 0) return;
    this.#active = (index + count) % count;
    Array.from(this.#list.children).forEach((item, i) => {
      item.classList.toggle("active", i === this.#active);
    });
    this.#face.setAttribute("aria-activedescendant", `option-${this.#active}`);
  }

  #choose(index: number): void {
    const select = this.#select;
    if (!select) return;
    if (select.selectedIndex !== index) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    this.#sync();
    this.#close();
    this.#face.focus();
  }

  #onOutside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this.#close();
  };

  #onKey = (event: KeyboardEvent): void => {
    const open = this.#isOpen();
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        if (open) this.#setActive(this.#active + (event.key === "ArrowDown" ? 1 : -1));
        else this.#open();
        break;
      case "Home":
        if (open) this.#setActive(0);
        break;
      case "End":
        if (open) this.#setActive(-1);
        break;
      case "Enter":
      case " ":
        if (open) this.#choose(this.#active);
        else this.#open();
        break;
      case "Escape":
        if (!open) return;
        this.#close();
        break;
      case "Tab":
        this.#close();
        return;
      default:
        return;
    }
    event.preventDefault();
  };
}
