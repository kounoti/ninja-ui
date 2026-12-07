/**
 * 導火線のプログレス(仮の案)。
 *
 * 縄の導火線を、火花がじりじりと進む。進んだ所は、焦げて黒くなる。
 * 画面に入った時に、0 から今の値まで燃え進む。
 *
 * 見た目違い(variant 属性): nawa(既定。縄)、kusari(鎖。進んだ所が熱で赤くなる)。
 *
 * 値は `value` と `max`(無ければ 100)から読む。`value` が無い時は、中身の「60%」のような数を読む。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: inline-block;
    inline-size: 12rem;
    max-inline-size: 100%;
    block-size: 1.5rem;
    vertical-align: middle;
    --p: 0;
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  .rope, .burnt {
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: calc(50% - 5px);
    block-size: 10px;
    box-sizing: border-box;
    border-radius: 5px;
  }
  .rope {
    inline-size: 100%;
    border: 2px solid var(--ink);
    background: repeating-linear-gradient(115deg, #c9ab7a 0 5px, #9a7d50 5px 8px);
  }
  .burnt {
    inline-size: calc(var(--p) * 100%);
    background: repeating-linear-gradient(115deg, #4a4046 0 5px, var(--ink) 5px 8px);
    transition: inline-size 1100ms cubic-bezier(0.3, 0, 0.3, 1);
  }

  :host([variant="kusari"]) .rope {
    background: repeating-linear-gradient(90deg, #9aa3ab 0 6px, #5b646c 6px 9px);
  }
  :host([variant="kusari"]) .burnt {
    border: 2px solid var(--ink);
    background: repeating-linear-gradient(90deg, #ffb24a 0 6px, #c8452c 6px 9px);
  }

  .spark {
    position: absolute;
    inset-inline-start: calc(var(--p) * 100%);
    inset-block-start: 50%;
    inline-size: 18px;
    block-size: 18px;
    margin: -9px;
    border-radius: 50%;
    background: radial-gradient(#fff 0 22%, #ffd15c 24% 48%, #c8452c 50% 66%, #0000 68%);
    transition: inset-inline-start 1100ms cubic-bezier(0.3, 0, 0.3, 1);
    animation: flick 240ms steps(2, jump-none) infinite alternate;
  }
  @keyframes flick {
    from { scale: 0.75; rotate: 0deg; }
    to { scale: 1.1; rotate: 40deg; }
  }

  @media (prefers-reduced-motion: reduce) {
    .burnt, .spark { transition: none; }
    .spark { animation: none; }
  }
</style>
<span class="rope" aria-hidden="true"></span>
<span class="burnt" aria-hidden="true"></span>
<span class="spark" aria-hidden="true"></span>
`;

export default class ProgressDoukasen extends HTMLElement {
  static observedAttributes = ["value", "max"];

  #seen = false;
  #watcher: IntersectionObserver | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "progressbar");
    this.#apply();
    // 見えてから燃やす。先に燃え終わっていると、動きに気づけない
    this.#watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      this.#seen = true;
      this.#watcher?.disconnect();
      this.#apply();
    });
    this.#watcher.observe(this);
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#apply();
  }

  #apply(): void {
    const max = Number(this.getAttribute("max") ?? 100) || 100;
    const given = this.getAttribute("value") ?? this.textContent?.match(/[\d.]+/)?.[0] ?? "0";
    const value = Math.min(max, Math.max(0, Number(given) || 0));
    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    this.style.setProperty("--p", this.#seen ? String(value / max) : "0");
  }
}
