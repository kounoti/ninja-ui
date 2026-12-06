/**
 * 巻物のアコーディオン(仮の案)。
 *
 * 見出しを押すと、巻物をほどくように下へ伸びる。下の端の軸が、転がりながら付いてくる。
 * 中の <summary> を見出しに、残りを中身にする。<details> ごと入れてもよい。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    margin-block: 0.5rem;
    --paper: var(--ninja-paper, #f3ecdf);
    --ink: var(--ninja-ink, #17161c);
    --rod: var(--ninja-clay, #a9896a);
  }
  :host([hidden]) { display: none; }

  .head {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 0.6em;
    inline-size: 100%;
    min-block-size: 2.75rem;
    padding: 0.6em 0.9em;
    border: 2px solid var(--ink);
    border-block-end: 0;
    border-radius: 4px 4px 0 0;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  .head:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 2px;
  }
  .mark {
    flex: none;
    inline-size: 0.6em;
    block-size: 0.6em;
    border-inline-end: 2px solid currentColor;
    border-block-end: 2px solid currentColor;
    rotate: -45deg;
    transition: rotate 300ms;
  }
  :host([open]) .mark { rotate: 45deg; }
  ::slotted(summary) { display: inline; list-style: none; }

  .wrap {
    display: grid;
    grid-template-rows: 0fr;
    border-inline: 2px solid var(--ink);
    background: var(--paper);
    transition: grid-template-rows 420ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  :host([open]) .wrap { grid-template-rows: 1fr; }
  .inner {
    min-block-size: 0;
    overflow: hidden;
    visibility: hidden;
    padding-inline: 0.9em;
    color: var(--ink);
    transition: visibility 0s 420ms;
  }
  :host([open]) .inner { visibility: visible; transition-delay: 0s; }

  /* 軸。開閉の間、縞が流れて転がって見える */
  .rod {
    block-size: 12px;
    margin-inline: -6px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: repeating-linear-gradient(#0000 0 4px, rgb(23 22 28 / 28%) 4px 6px) 0 0 / 100% 12px,
      var(--rod);
    transition: background-position 420ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  :host([open]) .rod { background-position: 0 36px; }

  @media (prefers-reduced-motion: reduce) {
    .wrap, .rod, .mark, .inner { transition: none; }
  }
</style>
<button class="head" part="head" type="button" aria-expanded="false" aria-controls="body">
  <span class="mark" aria-hidden="true"></span>
  <span><slot name="summary">項目</slot></span>
</button>
<div class="wrap" id="body" part="body"><div class="inner"><slot></slot></div></div>
<div class="rod" part="rod" aria-hidden="true"></div>
`;

export default class AccordionMakimono extends HTMLElement {
  static observedAttributes = ["open"];

  #head: HTMLButtonElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#head = root.querySelector(".head") as HTMLButtonElement;
    this.#head.addEventListener("click", () => this.toggleAttribute("open"));
  }

  connectedCallback(): void {
    // <details> ごと渡された時は、中身だけを取り出す
    const details = this.querySelector(":scope > details");
    if (details) details.replaceWith(...Array.from(details.childNodes));
    this.querySelector(":scope > summary")?.setAttribute("slot", "summary");
  }

  attributeChangedCallback(): void {
    this.#head.setAttribute("aria-expanded", String(this.hasAttribute("open")));
  }
}
