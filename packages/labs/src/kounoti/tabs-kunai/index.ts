import { animateSafe, DURATION, EASE } from "@ninja-ui/core/shared/motion";

/**
 * くないのタブ(仮の案)。
 *
 * 選んだタブの下に、くないが飛んできて刺さる。少し行き過ぎて、びよんと止まる。
 * 中の <button> を 1 つずつのタブとして読む。左右の矢印キーでも移れる。
 * button の後ろに同じ数の要素を並べると、それぞれのタブの中身になる(`role="tabpanel"` でもよい)。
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
    position: relative;
    display: flex;
    gap: 0.25rem;
    padding-block-end: 14px;
    border-block-end: 2px solid var(--ink);
    overflow-x: auto;
  }
  ::slotted(button) {
    all: unset;
    box-sizing: border-box;
    flex: none;
    min-block-size: 2.75rem;
    padding: 0.5em 1.1em;
    border-radius: 4px;
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
    opacity: 0.6;
  }
  ::slotted(button[aria-selected="true"]) { opacity: 1; }
  ::slotted(button:focus-visible) {
    outline: 2px solid var(--mark);
    outline-offset: -2px;
  }

  /* くない。刃を上に向けて、選んだタブの下に刺さる */
  .mark {
    position: absolute;
    inset-block-end: 0;
    inset-inline-start: 0;
    inline-size: 14px;
    block-size: 14px;
    margin-inline-start: -7px;
    background: var(--mark);
    clip-path: polygon(50% 0, 100% 62%, 62% 62%, 62% 100%, 38% 100%, 38% 62%, 0 62%);
    transition: translate 520ms cubic-bezier(0.2, 1.6, 0.35, 1);
  }

  .panel {
    padding: 0.9em 0.2em 0;
    color: var(--ink);
  }
  .panel[hidden] { display: none; }
  ::slotted([slot="panel"]) { padding: 0.9em 0.2em 0; color: var(--ink); }

  @media (prefers-reduced-motion: reduce) {
    .mark { transition: none; }
  }
</style>
<div class="list" part="list" role="tablist">
  <slot></slot>
  <span class="mark" part="mark" aria-hidden="true"></span>
</div>
<slot name="panel"></slot>
<div class="panel" part="panel" aria-live="polite"></div>
`;

export default class TabsKunai extends HTMLElement {
  #slot: HTMLSlotElement;
  #mark: HTMLElement;
  #panel: HTMLElement;
  #tabs: HTMLElement[] = [];
  #panels: HTMLElement[] = [];

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#mark = root.querySelector(".mark") as HTMLElement;
    this.#panel = root.querySelector(".panel") as HTMLElement;

    this.#slot.addEventListener("slotchange", this.#collect);
    this.addEventListener("click", (event) => {
      const tab = (event.target as Element).closest<HTMLElement>("button");
      if (tab && this.#tabs.includes(tab)) this.#select(tab, true);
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
    // 影の中から見た位置は offsetLeft では取れないので、画面上の位置の差で測る
    const list = this.#mark.parentElement as HTMLElement;
    const rect = selected.getBoundingClientRect();
    const center = rect.left - list.getBoundingClientRect().left + list.scrollLeft + rect.width / 2;
    this.#mark.style.translate = `${center}px 0`;
    // 中身があれば、選んだ物だけを見せる。無ければ、選んだ名前を出す
    const index = this.#tabs.indexOf(selected);
    this.#panels.forEach((panel, i) => {
      panel.hidden = i !== index;
    });
    this.#panel.hidden = this.#panels.length > 0;
    this.#panel.textContent = `「${selected.textContent?.trim() ?? ""}」を選んでいます`;

    if (!animate) return;
    // 上から落ちてきて、刺さる
    animateSafe(
      this.#mark,
      [
        { scale: "1 0.2", opacity: 0.4 },
        { scale: "1 1", opacity: 1 },
      ],
      {
        duration: DURATION.settle,
        easing: EASE.spring,
      },
    );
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
