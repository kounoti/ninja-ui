/**
 * ボタンの試作「button-wood」。
 *
 * 作り方は自由です。この中身は書き換えて構いません。
 * 約束は 1 つだけ: カスタム要素のクラスを export default すること。
 * タグの名前はフォルダから自動で決まります(labs-kimatata-button-wood)。
 *
 * 見た目違い(variant 属性): block、carved、endgrain。先頭が既定です。
 * 処理は同じで、見た目だけが違う物をここにまとめます。処理も違う時は、別の案にしてください。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-block;
    max-inline-size: 100%;
  }
  :host([hidden]) { display: none; }

  button {
    all: unset;
    box-sizing: border-box;
    display: block;
    max-inline-size: 100%;
    position: relative;
    isolation: isolate;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible { outline: 3px solid #e8a643; outline-offset: 4px; }
  button:disabled { cursor: not-allowed; filter: grayscale(0.35); opacity: 0.58; }

  .surface {
    display: block;
    box-sizing: border-box;
    max-inline-size: 100%;
  }
  .label {
    display: block;
    max-inline-size: min(18rem, 72vw);
    padding: 0.8em 1.5em;
    overflow-wrap: anywhere;
    text-align: center;
    font: inherit;
    font-weight: 750;
  }

  :host(:not([variant])) .surface,
  :host([variant="block"]) .surface {
    padding: 0.42rem;
    border: 1px solid #402719;
    border-radius: 9px;
    background:
      radial-gradient(ellipse 13% 32% at 73% 48%, transparent 0 29%, #70421f 34% 38%, #e8ba7c 42% 46%, transparent 52%),
      radial-gradient(ellipse 4% 12% at 73% 48%, #56331d 0 36%, #985d31 55%, transparent 76%),
      repeating-linear-gradient(3deg, transparent 0 8px, #60391f55 9px 10px, #f8d69b55 11px 12px, transparent 14px 23px),
      linear-gradient(100deg, #c58b50 0%, #d7a66a 19%, #c28b53 47%, #e1b779 72%, #b77742 100%);
    box-shadow: 0 2px 0 #382116, 0 5px 0 #2b1a12, 0 9px 14px #21150f55;
  }
  :host(:not([variant])) .label,
  :host([variant="block"]) .label {
    color: #fff3dc;
    letter-spacing: 0.045em;
    text-shadow: 0 1px 2px #3a2115aa;
  }

  :host([variant="carved"]) .surface {
    padding: 0.55rem;
    border: 1px solid #4b2a18;
    border-radius: 13px;
    background: linear-gradient(145deg, #e2b875, #8a512b 48%, #59341f);
    box-shadow: 0 2px 0 #4e2c1a, 0 5px 0 #392216, 0 9px 13px #21150f55;
  }
  :host([variant="carved"]) .label {
    max-inline-size: min(18rem, 72vw);
    padding: 0.9em 1.6em;
    border: 1px solid #5b351f;
    border-radius: 6px;
    background: repeating-linear-gradient(178deg, transparent 0 7px, #59351d55 8px, #efc98a55 9px, transparent 11px 20px), linear-gradient(105deg, #b9783f, #d6a467 27%, #b87d48 68%, #d7a968);
    color: #f8e5c4;
    letter-spacing: 0.05em;
  }

  :host([variant="endgrain"]) .surface {
    padding: 0.48rem;
    border: 1px solid #472919;
    border-radius: 15px;
    background:
      repeating-radial-gradient(ellipse 65% 125% at 50% 49%, transparent 0 6px, #70432299 7px 8px, #f0c48288 9px 10px, transparent 11px 14px),
      radial-gradient(ellipse at 32% 20%, #edc78d, #d8a76a 44%, #a86e3d 100%);
    box-shadow: 0 2px 0 #432719, 0 5px 0 #301e14, 0 10px 15px #21150f66;
  }
  :host([variant="endgrain"]) .label {
    max-inline-size: min(17rem, 70vw);
    padding: 0.85em 1.45em;
    border-radius: 8px;
    background: #42281735;
    color: #fff0d4;
    letter-spacing: 0.045em;
  }

  button:hover { filter: brightness(1.08); }
  button:active,
  button.pressed { translate: 0 4px; }
  @media (prefers-reduced-motion: reduce) {
    button { transition: none; }
  }
</style>
<button part="base" type="button">
  <span class="surface" part="surface"><span class="label" part="label"><slot></slot></span></span>
</button>
`;

export default class ButtonWood extends HTMLElement {
  static observedAttributes = ["disabled"];
  #button: HTMLButtonElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#button = root.querySelector("button") as HTMLButtonElement;
    this.#button.addEventListener("click", this.#onClick);
    this.#button.addEventListener("pointerdown", () =>
      this.#button.classList.add("pressed"),
    );
    for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"]) {
      this.#button.addEventListener(type, () =>
        this.#button.classList.remove("pressed"),
      );
    }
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
