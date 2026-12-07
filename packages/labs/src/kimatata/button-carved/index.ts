/** 周囲を面取りし、中央に文字を彫り込んだような木札ボタン。 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; max-inline-size: 100%; }
  :host([hidden]) { display: none; }
  button {
    all: unset;
    box-sizing: border-box;
    display: block;
    max-inline-size: 100%;
    position: relative;
    padding: 0.55rem;
    border: 1px solid #4b2a18;
    border-radius: 13px;
    background: linear-gradient(145deg, #e2b875, #8a512b 48%, #59341f);
    box-shadow: 0 2px 0 #4e2c1a, 0 5px 0 #392216, 0 9px 13px #21150f55;
    color: #f5dfb8;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: translate 110ms ease, box-shadow 110ms ease;
  }
  .bevel {
    display: block;
    position: relative;
    border-radius: 8px;
    padding: 3px;
    background: linear-gradient(135deg, #f4d49b 0%, #a66c3b 24%, #60371f 78%, #d29a5c 100%);
    box-shadow: inset 1px 1px 2px #fff1cd99, inset -2px -2px 3px #482a1d99;
  }
  .face {
    display: block;
    max-inline-size: min(18rem, 72vw);
    padding: 0.9em 1.6em;
    overflow-wrap: anywhere;
    border: 1px solid #5b351f;
    border-radius: 6px;
    background:
      radial-gradient(ellipse 11% 30% at 27% 53%, transparent 0 32%, #70421f88 37% 41%, #edc58b77 45% 49%, transparent 56%),
      repeating-linear-gradient(178deg, transparent 0 7px, #59351d55 8px, #efc98a55 9px, transparent 11px 20px),
      linear-gradient(105deg, #b9783f, #d6a467 27%, #b87d48 68%, #d7a968);
    box-shadow: inset 0 2px 5px #4d2d1f99, inset 0 -1px 1px #fff0c977;
    color: #f8e5c4;
    text-align: center;
    font: inherit;
    font-weight: 750;
    letter-spacing: 0.05em;
    text-shadow: 0 1px 1px #3d2418;
  }
  button:hover .face { filter: brightness(1.08); }
  button:active, button.pressed { translate: 0 4px; box-shadow: 0 1px 0 #4e2c1a, 0 2px 0 #392216, 0 4px 7px #21150f55; }
  button:focus-visible { outline: 3px solid #e8a643; outline-offset: 4px; }
  button:disabled { cursor: not-allowed; filter: grayscale(0.35); opacity: 0.58; }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
</style>
<button part="base" type="button"><span class="bevel" part="bevel"><span class="face" part="face"><slot></slot></span></span></button>
`;

export default class ButtonCarved extends HTMLElement {
  static observedAttributes = ["disabled"];
  #button: HTMLButtonElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#button = root.querySelector("button") as HTMLButtonElement;
    this.#button.addEventListener("click", this.#onClick);
    this.#button.addEventListener("pointerdown", () => this.#button.classList.add("pressed"));
    for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"])
      this.#button.addEventListener(type, () => this.#button.classList.remove("pressed"));
  }

  attributeChangedCallback(): void {
    this.#button.disabled = this.hasAttribute("disabled");
  }

  #onClick = (): void => {
    const form = this.closest("form");
    if (!form) return;
    const type = this.getAttribute("type") ?? "submit";
    if (type === "submit") form.requestSubmit();
    else if (type === "reset") form.reset();
  };
}
