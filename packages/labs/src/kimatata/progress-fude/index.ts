/**
 * プログレスの試作「progress-fude」。
 *
 * 作り方は自由です。この中身は書き換えて構いません。
 * 約束は 1 つだけ: カスタム要素のクラスを export default すること。
 * タグの名前はフォルダから自動で決まります(labs-kimatata-progress-fude)。
 *
 * 見た目違い(variant 属性): bokashi、fude-sen。先頭が既定です。
 * 処理は同じで、見た目だけが違う物をここにまとめます。処理も違う時は、別の案にしてください。
 */

/** 筆運びのかすれ方を variant で切り替える墨の進捗線。 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-block;
    inline-size: min(100%, 28rem);
    vertical-align: middle;
    --ink: var(--ninja-ink, #171614);
  }
  :host([hidden]) { display: none; }
  .shell { position: relative; isolation: isolate; }
  .brush { display: block; inline-size: 100%; overflow: visible; }
  .track { fill: #e1ded8; }
  .paint-layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    clip-path: inset(0 100% 0 0);
    transition: clip-path 1050ms cubic-bezier(0.16, 0.75, 0.25, 1);
  }
  .paint { fill: var(--ink); }
  .bristle { fill: #393733; opacity: 0.55; }
  .fude-sen { display: none; }
  :host([variant="fude-sen"] ) .bokashi { display: none; }
  :host([variant="fude-sen"] ) .fude-sen { display: block; }
  :host([variant="fude-sen"] ) .paint-layer { transition-duration: 820ms; }
  :host([variant="fude-sen"] ) .track { fill: #dedbd5; }
  :host([variant="fude-sen"] ) .bristle { fill: #302e2a; opacity: 0.78; }
  .shell::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 42% 8% 18%;
    background: #1716140b;
    filter: blur(6px);
    border-radius: 50%;
  }
  @media (prefers-reduced-motion: reduce) { .paint-layer { transition: none; } }
</style>
<div class="shell" part="track">
  <svg class="brush track bokashi" viewBox="0 0 440 76" preserveAspectRatio="none" aria-hidden="true">
    <path d="M10 39 C10 34 15 29 25 25 C32 22 41 22 51 24 C105 27 174 25 229 25 C298 25 364 26 405 25 C421 25 432 28 436 33 C440 37 440 42 436 46 C431 51 420 53 405 51 C351 49 292 51 233 50 C164 49 102 49 54 51 C41 53 31 51 24 48 C15 45 10 42 10 39Z" />
  </svg>
  <svg class="brush track fude-sen" viewBox="0 0 440 64" preserveAspectRatio="none" aria-hidden="true">
    <path d="M8 31 C20 26 31 27 47 28 C83 29 105 24 139 27 C176 30 191 25 226 27 C263 29 292 24 324 26 C357 28 390 23 431 27 C437 28 438 34 431 36 C396 39 371 36 340 39 C306 42 277 37 244 40 C208 43 181 38 145 41 C109 43 82 38 52 41 C32 43 17 42 8 38 C4 36 4 33 8 31Z" />
  </svg>
  <div class="paint-layer" part="paint" aria-hidden="true">
    <svg class="brush paint bokashi" viewBox="0 0 440 76" preserveAspectRatio="none">
      <path d="M10 39 C10 34 15 29 25 25 C32 22 41 22 51 24 C105 27 174 25 229 25 C298 25 364 26 405 25 C421 25 432 28 436 33 C440 37 440 42 436 46 C431 51 420 53 405 51 C351 49 292 51 233 50 C164 49 102 49 54 51 C41 53 31 51 24 48 C15 45 10 42 10 39Z" />
      <path class="bristle" d="M31 31 C105 29 181 29 253 29 C312 29 364 30 407 29 L407 31 C354 32 308 31 252 32 C174 32 103 33 31 34Z" />
    </svg>
    <svg class="brush paint fude-sen" viewBox="0 0 440 64" preserveAspectRatio="none">
      <path d="M8 31 C20 26 31 27 47 28 C83 29 105 24 139 27 C176 30 191 25 226 27 C263 29 292 24 324 26 C357 28 390 23 431 27 C437 28 438 34 431 36 C396 39 371 36 340 39 C306 42 277 37 244 40 C208 43 181 38 145 41 C109 43 82 38 52 41 C32 43 17 42 8 38 C4 36 4 33 8 31Z" />
      <path class="bristle" d="M17 31 C77 29 111 33 167 30 C230 27 286 32 347 28 C380 26 408 27 430 29 L430 31 C389 30 377 33 346 32 C283 36 226 30 169 34 C107 37 69 32 17 34Z" />
      <path class="bristle" d="M30 37 C92 36 118 39 168 36 C229 33 264 39 321 35 C363 32 398 34 423 32 L422 34 C389 38 361 36 324 39 C265 42 227 37 170 40 C115 43 84 39 30 40Z" />
    </svg>
  </div>
</div>
`;

export default class ProgressFude extends HTMLElement {
  static observedAttributes = ["value", "max", "variant"];
  #paintLayer: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#paintLayer = root.querySelector(".paint-layer") as HTMLElement;
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "progressbar");
    if (
      !this.hasAttribute("aria-label") &&
      !this.hasAttribute("aria-labelledby")
    ) {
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
    const value = Math.min(
      max,
      Math.max(0, Number.isFinite(rawValue) ? rawValue : 0),
    );
    const percent = (value / max) * 100;

    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    this.#paintLayer.style.clipPath =
      percent === 100
        ? "inset(0)"
        : percent === 0
          ? "inset(0 100% 0 0)"
          : this.getAttribute("variant") === "fude-sen"
            ? `polygon(0 0, calc(${percent}% - 2.2%) 0, calc(${percent}% - 1.1%) 16%, ${percent}% 29%, calc(${percent}% - 1.7%) 39%, ${percent}% 51%, calc(${percent}% - 2.4%) 63%, calc(${percent}% - 0.6%) 74%, calc(${percent}% - 1.6%) 87%, ${percent}% 100%, 0 100%)`
            : `polygon(0 0, calc(${percent}% - 3.8%) 0, calc(${percent}% - 1.5%) 10%, ${percent}% 26%, ${percent}% 74%, calc(${percent}% - 1.5%) 90%, calc(${percent}% - 3.8%) 100%, 0 100%)`;
  }
}
