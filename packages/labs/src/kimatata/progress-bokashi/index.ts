/** 漢字の「一」の筆運びを意識した、太くまっすぐな墨の進捗線。 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-block;
    inline-size: min(100%, 28rem);
    vertical-align: middle;
    --ink: var(--ninja-ink, #171614);
  }
  :host([hidden]) {
    display: none;
  }
  .shell {
    position: relative;
    isolation: isolate;
  }
  .brush {
    display: block;
    inline-size: 100%;
    overflow: visible;
  }
  .track {
    fill: #e1ded8;
  }
  .paint-layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    clip-path: inset(0 100% 0 0);
    transition: clip-path 1050ms cubic-bezier(0.16, 0.75, 0.25, 1);
  }
  .paint {
    display: block;
    inline-size: 100%;
    overflow: visible;
    fill: var(--ink);
  }
  .bristle {
    fill: #393733;
    opacity: 0.55;
  }
  .shell::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 42% 8% 18%;
    background: #1716140b;
    filter: blur(6px);
    border-radius: 50%;
  }
  @media (prefers-reduced-motion: reduce) {
    .paint-layer {
      transition: none;
    }
  }
</style>
<div class="shell" part="track">
  <svg class="brush track" viewBox="0 0 440 76" preserveAspectRatio="none" aria-hidden="true">
    <path d="M10 39 C10 34 15 29 25 25 C32 22 41 22 51 24 C105 27 174 25 229 25 C298 25 364 26 405 25 C421 25 432 28 436 33 C440 37 440 42 436 46 C431 51 420 53 405 51 C351 49 292 51 233 50 C164 49 102 49 54 51 C41 53 31 51 24 48 C15 45 10 42 10 39Z" />
  </svg>
  <div class="paint-layer" part="paint" aria-hidden="true">
    <svg class="brush paint" viewBox="0 0 440 76" preserveAspectRatio="none">
      <path d="M10 39 C10 34 15 29 25 25 C32 22 41 22 51 24 C105 27 174 25 229 25 C298 25 364 26 405 25 C421 25 432 28 436 33 C440 37 440 42 436 46 C431 51 420 53 405 51 C351 49 292 51 233 50 C164 49 102 49 54 51 C41 53 31 51 24 48 C15 45 10 42 10 39Z" />
      <path class="bristle" d="M31 31 C105 29 181 29 253 29 C312 29 364 30 407 29 L407 31 C354 32 308 31 252 32 C174 32 103 33 31 34Z" />
    </svg>
  </div>
</div>
`;

export default class ProgressBokashi extends HTMLElement {
  static observedAttributes = ["value", "max"];

  #paintLayer: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#paintLayer = root.querySelector(".paint-layer") as HTMLElement;
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "progressbar");
    if (!this.hasAttribute("aria-label") && !this.hasAttribute("aria-labelledby")) {
      this.setAttribute("aria-label", "進捗");
    }
    this.#apply();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#apply();
  }

  #apply(): void {
    const rawMax = Number(this.getAttribute("max") ?? 100);
    const max = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 100;
    const textValue = this.textContent?.match(/[\d.]+/)?.[0];
    const rawValue = Number(this.getAttribute("value") ?? textValue ?? 0);
    const value = Math.min(max, Math.max(0, Number.isFinite(rawValue) ? rawValue : 0));
    const percent = (value / max) * 100;

    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    this.#paintLayer.style.clipPath =
      percent === 100
        ? "inset(0)"
        : percent === 0
          ? "inset(0 100% 0 0)"
          : `polygon(0 0, calc(${percent}% - 3.8%) 0, calc(${percent}% - 1.5%) 10%, ${percent}% 26%, ${percent}% 74%, calc(${percent}% - 1.5%) 90%, calc(${percent}% - 3.8%) 100%, 0 100%)`;
  }
}
