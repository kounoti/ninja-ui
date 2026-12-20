/**
 * 忍びの札を思わせる、色と忍具の印で知らせる静かなアラート。
 *
 * 見た目違い(variant 属性): info、alert、danger、warning。先頭が既定です。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: block;
    --tone: #243f70;
    --wash: #dce5f2;
    --ink: #14213a;
  }
  :host([hidden]) {
    display: none;
  }
  .body {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    inline-size: 100%;
    min-block-size: 5.25rem;
    padding: 0.85rem 1rem;
    overflow: hidden;
    border: 2px solid var(--tone);
    border-radius: 3px;
    background:
      linear-gradient(135deg, transparent 0 74%, color-mix(in srgb, var(--tone) 8%, transparent) 74% 76%, transparent 76%),
      var(--wash);
    color: var(--ink);
    font: inherit;
    line-height: 1.55;
    box-shadow: 4px 4px 0 color-mix(in srgb, var(--tone) 28%, transparent);
  }
  .body::before,
  .body::after {
    position: absolute;
    inset-inline-end: 0.55rem;
    inline-size: 1.1rem;
    block-size: 3px;
    background: var(--tone);
    content: "";
    opacity: 0.65;
    rotate: -45deg;
  }
  .body::before { inset-block-start: 0.55rem; }
  .body::after { inset-block-end: 0.55rem; }
  .icon {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: 3.2rem;
    block-size: 3.2rem;
    border: 2px solid var(--tone);
    border-radius: 3px;
    background: var(--tone);
    color: #fffaf0;
    box-shadow: inset 0 0 0 3px color-mix(in srgb, #fffaf0 28%, transparent);
  }
  .icon svg {
    inline-size: 2.1rem;
    block-size: 2.1rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 2.4;
  }
  .kind {
    display: block;
    margin-block-end: 0.4rem;
    color: var(--tone);
    font-size: 1em;
    font-weight: 900;
    letter-spacing: 0.08em;
  }
  .message {
    min-inline-size: 0;
    overflow-wrap: anywhere;
    font-weight: 700;
  }
  .content {
    flex: 1;
    min-inline-size: 0;
    padding-block: 0.05rem;
  }
  :host([variant="alert"]) {
    --tone: #c7483b;
    --wash: #f7ded7;
    --ink: #471a16;
  }
  :host([variant="danger"]) {
    --tone: #7a1c1a;
    --wash: #f0d7d2;
    --ink: #35100f;
  }
  :host([variant="warning"]) {
    --tone: #b17a12;
    --wash: #f6e8bd;
    --ink: #382800;
  }
  :host(:focus-within) .body {
    outline: 2px solid var(--tone);
    outline-offset: 2px;
  }
</style>
<div class="body" part="body">
  <span class="icon" aria-hidden="true"></span>
  <span class="content">
    <span class="kind"></span>
    <span class="message"><slot></slot></span>
  </span>
</div>
`;

export default class AlertShikiri extends HTMLElement {
  static observedAttributes = ["variant"];

  #icon: HTMLElement;
  #kind: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#icon = root.querySelector(".icon") as HTMLElement;
    this.#kind = root.querySelector(".kind") as HTMLElement;
  }

  connectedCallback(): void {
    this.#updateKind();
  }

  attributeChangedCallback(): void {
    this.#updateKind();
  }

  #updateKind(): void {
    const kinds: Record<string, { icon: string; label: string }> = {
      info: {
        icon: '<svg viewBox="0 0 48 48"><path d="M13 11c-4 0-6 3-6 6v15c0 4 3 6 6 6h22c4 0 6-3 6-6V17c0-3-2-6-6-6H13Z"/><path d="M13 11v27M20 19h13M20 25h10M20 31h7"/><path d="M7 17h6"/></svg>',
        label: "情報",
      },
      alert: {
        icon: '<svg viewBox="0 0 48 48"><path d="m24 5 7 15-7 6-7-6 7-15Z"/><path d="m24 26 7 6-7 11-7-11 7-6Z"/><path d="m31 20 12 4-12 8M17 20 5 24l12 8"/></svg>',
        label: "お知らせ",
      },
      danger: {
        icon: '<svg viewBox="0 0 48 48"><path d="m24 5 5 13 14-5-5 14 5 5-14 3-5 8-5-13-14 5 5-14-5-5 14-3 5-8Z"/><circle cx="24" cy="24" r="4"/></svg>',
        label: "危険",
      },
      warning: {
        icon: '<svg viewBox="0 0 48 48"><path d="M24 5 39 22 24 43 9 22 24 5Z"/><path d="M24 15v11M24 33v.5"/><path d="M9 22h30"/></svg>',
        label: "注意",
      },
    };
    const kind = kinds[this.getAttribute("variant") ?? "info"] ?? {
      icon: "i",
      label: "情報",
    };
    this.#icon.innerHTML = kind.icon;
    this.#kind.textContent = kind.label;
  }
}
