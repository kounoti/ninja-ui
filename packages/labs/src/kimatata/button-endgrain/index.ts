/** 木口の年輪を見せる、木の塊そのもののようなボタン。 */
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
    isolation: isolate;
    padding: 0.48rem;
    border: 1px solid #472919;
    border-radius: 15px;
    background: linear-gradient(180deg, #925b31, #4a2b1a);
    box-shadow: 0 2px 0 #432719, 0 5px 0 #301e14, 0 10px 15px #21150f66;
    color: #fff0d4;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: translate 110ms ease, box-shadow 110ms ease;
  }
  button::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 3px;
    border: 1px solid #efc98a88;
    border-radius: 11px;
    background:
      radial-gradient(ellipse 10% 14% at 48% 49%, #6b3f24 0 13%, #b27b46 16% 20%, transparent 23%),
      repeating-radial-gradient(ellipse 65% 125% at 50% 49%, transparent 0 6px, #70432299 7px 8px, #f0c48288 9px 10px, transparent 11px 14px),
      radial-gradient(ellipse at 32% 20%, #edc78d, #d8a76a 44%, #a86e3d 100%);
    box-shadow: inset 0 2px 4px #fff0c977, inset 0 -5px 8px #4c2b1c88;
  }
  .label {
    display: block;
    max-inline-size: min(17rem, 70vw);
    padding: 0.85em 1.45em;
    overflow-wrap: anywhere;
    border-radius: 8px;
    background: #42281735;
    box-shadow: inset 0 1px 3px #42281777, 0 1px 0 #f4d69b55;
    text-align: center;
    font: inherit;
    font-weight: 750;
    letter-spacing: 0.045em;
    text-shadow: 0 1px 2px #3a2115;
  }
  button:hover { filter: brightness(1.08); }
  button:active, button.pressed { translate: 0 4px; box-shadow: 0 1px 0 #432719, 0 2px 0 #301e14, 0 4px 8px #21150f66; }
  button:focus-visible { outline: 3px solid #e8a643; outline-offset: 4px; }
  button:disabled { cursor: not-allowed; filter: grayscale(0.35); opacity: 0.58; }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
</style>
<button part="base" type="button"><span class="label" part="label"><slot></slot></span></button>
`;

export default class ButtonEndgrain extends HTMLElement {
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
