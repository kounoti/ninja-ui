/** 木の角材を削り出したような、厚みと木目のあるボタン。 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; max-inline-size: 100%; }
  :host([hidden]) { display: none; }
  button {
    all: unset;
    box-sizing: border-box;
    position: relative;
    isolation: isolate;
    display: block;
    max-inline-size: 100%;
    padding: 0.42rem;
    border: 1px solid #402719;
    border-radius: 9px;
    background: linear-gradient(180deg, #754626 0%, #482b1b 100%);
    box-shadow: 0 2px 0 #382116, 0 5px 0 #2b1a12, 0 9px 14px #21150f55;
    color: #fff3dc;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: translate 100ms ease, box-shadow 100ms ease, filter 120ms ease;
  }
  button::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 3px;
    border: 1px solid #f4cb8a88;
    border-radius: 6px;
    background:
      radial-gradient(ellipse 13% 32% at 73% 48%, transparent 0 29%, #70421f 34% 38%, #e8ba7c 42% 46%, transparent 52%),
      radial-gradient(ellipse 4% 12% at 73% 48%, #56331d 0 36%, #985d31 55%, transparent 76%),
      repeating-linear-gradient(3deg, transparent 0 8px, #60391f55 9px 10px, #f8d69b55 11px 12px, transparent 14px 23px),
      linear-gradient(100deg, #c58b50 0%, #d7a66a 19%, #c28b53 47%, #e1b779 72%, #b77742 100%);
    box-shadow: inset 0 2px 3px #fff0c966, inset 0 -4px 7px #53311f77;
  }
  .label {
    display: block;
    position: relative;
    max-inline-size: min(18rem, 72vw);
    padding: 0.8em 1.5em;
    overflow-wrap: anywhere;
    text-align: center;
    font: inherit;
    font-weight: 750;
    letter-spacing: 0.045em;
    text-shadow: 0 1px 2px #3a2115aa;
  }
  button:hover { filter: brightness(1.08); }
  button:active, button.pressed {
    translate: 0 4px;
    box-shadow: 0 1px 0 #382116, 0 2px 0 #2b1a12, 0 4px 8px #21150f55;
  }
  button:focus-visible { outline: 3px solid #e8a643; outline-offset: 4px; }
  button:disabled { cursor: not-allowed; filter: grayscale(0.35); opacity: 0.58; }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
</style>
<button part="base" type="button"><span class="label" part="label"><slot></slot></span></button>
`;

export default class ButtonBlock extends HTMLElement {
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
