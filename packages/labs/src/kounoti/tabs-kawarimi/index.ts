import { KEMURI_CSS, kemuri } from "../kemuri-base";

/**
 * 変わり身のタブ(仮の案)。
 *
 * タブを切り替えると、中身の足元に煙玉が落ちて割れ、煙が晴れると別の中身に入れ替わっている。
 * 中の <button> を 1 つずつのタブとして読む。左右の矢印キーでも移れる。
 * button の後ろに同じ数の要素を並べると、それぞれのタブの中身になる(`role="tabpanel"` でもよい)。
 *
 * 見た目違い(variant 属性): moku(既定。玉が割れて、煙が吹き出す)、pon(漫画風の白い丸)。
 * 処理は同じで、煙の描き方だけが違う(../kemuri-base.ts)。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
    --mark: var(--ninja-vermilion, #c8452c);
  }
  :host([hidden]) { display: none; }

  .list {
    display: flex;
    gap: 0.25rem;
    border-block-end: 2px solid var(--ink);
    overflow-x: auto;
  }
  ::slotted(button) {
    all: unset;
    box-sizing: border-box;
    flex: none;
    min-block-size: 2.75rem;
    padding: 0.5em 1.1em;
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
    opacity: 0.6;
  }
  ::slotted(button[aria-selected="true"]) {
    opacity: 1;
    box-shadow: inset 0 -4px 0 var(--mark);
  }
  ::slotted(button:focus-visible) {
    outline: 2px solid var(--mark);
    outline-offset: -2px;
  }

  .stage { position: relative; }
  .panel {
    padding: 0.9em 0.2em 0;
    color: var(--ink);
  }
  .panel[hidden] { display: none; }
  ::slotted([slot="panel"]) { padding: 0.9em 0.2em 0; color: var(--ink); }
${KEMURI_CSS}
</style>
<div class="list" part="list" role="tablist">
  <slot></slot>
</div>
<div class="stage" part="stage">
  <slot name="panel"></slot>
  <div class="panel" part="panel" aria-live="polite"></div>
  <div class="smoke" aria-hidden="true"></div>
</div>
`;

export default class TabsKawarimi extends HTMLElement {
  #slot: HTMLSlotElement;
  #panel: HTMLElement;
  #smoke: HTMLElement;
  #tabs: HTMLElement[] = [];
  #panels: HTMLElement[] = [];
  #current: HTMLElement | null = null;
  #swapTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#panel = root.querySelector(".panel") as HTMLElement;
    this.#smoke = root.querySelector(".smoke") as HTMLElement;

    this.#slot.addEventListener("slotchange", this.#collect);
    this.addEventListener("click", (event) => {
      const tab = (event.target as Element).closest<HTMLElement>("button");
      if (tab && this.#tabs.includes(tab) && tab !== this.#current) this.#select(tab, true);
    });
    this.addEventListener("keydown", this.#onKey);
  }

  connectedCallback(): void {
    // 入れ物(タブの並びを包む div など)をほどいて、タブと中身を自分の直下に並べ直す
    const tabs = Array.from(this.querySelectorAll("button"));
    const given = Array.from(this.querySelectorAll<HTMLElement>('[role="tabpanel"]'));
    const panels =
      given.length > 0
        ? given
        : Array.from(this.children).filter(
            (el): el is HTMLElement =>
              el instanceof HTMLElement && el.tagName !== "BUTTON" && !el.querySelector("button"),
          );
    for (const panel of panels) panel.slot = "panel";
    this.#panels = panels;
    if (tabs.some((tab) => tab.parentElement !== this)) this.replaceChildren(...tabs, ...panels);
  }

  disconnectedCallback(): void {
    clearTimeout(this.#swapTimer);
  }

  #collect = (): void => {
    this.#tabs = this.#slot
      .assignedElements()
      .filter((el): el is HTMLElement => el instanceof HTMLButtonElement);
    for (const tab of this.#tabs) {
      tab.setAttribute("role", "tab");
      tab.setAttribute("type", "button");
    }
    const first =
      this.#tabs.find((tab) => tab.getAttribute("aria-selected") === "true") ?? this.#tabs[0];
    if (first) this.#select(first, false);
  };

  #select(selected: HTMLElement, animate: boolean): void {
    for (const tab of this.#tabs) {
      const on = tab === selected;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    const previous = this.#current;
    this.#current = selected;
    clearTimeout(this.#swapTimer);
    // 煙が中身を覆い切る時に入れ替える。煙を出さない時(動きを減らす設定など)は、すぐ入れ替える
    // よく触る部品なので、お知らせより早く晴らす
    const smoke = animate ? kemuri(this.#smoke, this, 0.7) : null;
    if (!smoke || !previous) {
      this.#swap(selected);
      return;
    }
    // 元のページが先に中身を切り替えていても、煙が濃くなるまでは前の中身を見せておく
    this.#swap(previous);
    this.#swapTimer = setTimeout(() => this.#swap(selected), smoke.peak);
  }

  /** 中身があれば、選んだ物だけを見せる。無ければ、選んだ名前を出す */
  #swap(selected: HTMLElement): void {
    const index = this.#tabs.indexOf(selected);
    this.#panels.forEach((panel, i) => {
      panel.hidden = i !== index;
    });
    this.#panel.hidden = this.#panels.length > 0;
    this.#panel.textContent = `「${selected.textContent?.trim() ?? ""}」を選んでいます`;
  }

  #onKey = (event: KeyboardEvent): void => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const current = this.#tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    const next = this.#tabs[(current + step + this.#tabs.length) % this.#tabs.length];
    if (!next) return;
    event.preventDefault();
    this.#select(next, true);
    next.focus();
  };
}
