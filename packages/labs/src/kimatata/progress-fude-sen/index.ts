/** 筆をひと息で横に引いたような、細くかすれた墨の進捗線。 */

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
  .brush {
    display: block;
    inline-size: 100%;
    overflow: visible;
  }
  .track,
  .paint {
    display: block;
    inline-size: 100%;
    overflow: visible;
  }
  .track {
    fill: #dedbd5;
  }
  .paint-layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    clip-path: inset(0 100% 0 0);
    transition: clip-path 820ms cubic-bezier(0.2, 0.65, 0.25, 1);
  }
  .paint {
    fill: var(--ink);
  }
  .bristle {
    fill: #302e2a;
    opacity: 0.78;
  }
  .shell {
    position: relative;
    isolation: isolate;
  }
  .shell::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 28% 2% 20%;
    background: #1716140d;
    filter: blur(7px);
    border-radius: 50%;
  }
  @media (prefers-reduced-motion: reduce) {
    .paint-layer {
      transition: none;
    }
  }
</style>
<div class="shell" part="track">
  <svg class="brush track" viewBox="0 0 440 64" preserveAspectRatio="none" aria-hidden="true">
    <path d="M8 31 C20 26 31 27 47 28 C83 29 105 24 139 27 C176 30 191 25 226 27 C263 29 292 24 324 26 C357 28 390 23 431 27 C437 28 438 34 431 36 C396 39 371 36 340 39 C306 42 277 37 244 40 C208 43 181 38 145 41 C109 43 82 38 52 41 C32 43 17 42 8 38 C4 36 4 33 8 31Z" />
  </svg>
  <div class="paint-layer" part="paint" aria-hidden="true">
    <svg class="brush paint" viewBox="0 0 440 64" preserveAspectRatio="none">
      <path d="M8 31 C20 26 31 27 47 28 C83 29 105 24 139 27 C176 30 191 25 226 27 C263 29 292 24 324 26 C357 28 390 23 431 27 C437 28 438 34 431 36 C396 39 371 36 340 39 C306 42 277 37 244 40 C208 43 181 38 145 41 C109 43 82 38 52 41 C32 43 17 42 8 38 C4 36 4 33 8 31Z" />
      <path class="bristle" d="M17 31 C77 29 111 33 167 30 C230 27 286 32 347 28 C380 26 408 27 430 29 L430 31 C389 30 377 33 346 32 C283 36 226 30 169 34 C107 37 69 32 17 34Z" />
      <path class="bristle" d="M30 37 C92 36 118 39 168 36 C229 33 264 39 321 35 C363 32 398 34 423 32 L422 34 C389 38 361 36 324 39 C265 42 227 37 170 40 C115 43 84 39 30 40Z" />
      <path d="M28 27 C52 25 72 26 95 27 L93 28 C66 28 50 28 28 29Z" />
      <path d="M373 24 C392 22 411 24 431 26 L430 27 C409 26 392 25 373 26Z" />
    </svg>
  </div>
</div>
`;

export default class ProgressFudeSen extends HTMLElement {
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
          : `polygon(0 0, calc(${percent}% - 2.2%) 0, calc(${percent}% - 1.1%) 16%, ${percent}% 29%, calc(${percent}% - 1.7%) 39%, ${percent}% 51%, calc(${percent}% - 2.4%) 63%, calc(${percent}% - 0.6%) 74%, calc(${percent}% - 1.6%) 87%, ${percent}% 100%, 0 100%)`;
  }
}
