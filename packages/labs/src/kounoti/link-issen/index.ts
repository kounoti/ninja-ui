import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 一閃(いっせん)のリンク(仮の案)。
 *
 * カーソルを乗せるか、キーボードで移ると、刀の光が斜めに走り抜ける。
 * 元のリンクはそのまま残し、外側を包むだけ(mode: wrap)。行き先も、押した時の働きも変えない。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; position: relative; }
  :host([hidden]) { display: none; }

  /* 光は、リンクの形からはみ出さない。リンク自身(枠の外の強調線など)は切らない */
  .fx {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: 4px;
    pointer-events: none;
  }
  .slash {
    position: absolute;
    inset-block: -30%;
    inset-inline-start: 0;
    inline-size: 28%;
    background: linear-gradient(90deg, #0000, rgb(255 255 255 / 85%), #0000);
    transform: translateX(-160%) skewX(-24deg);
  }
</style>
<slot></slot>
<span class="fx" aria-hidden="true"><span class="slash"></span></span>
`;

export default class LinkIssen extends HTMLElement {
  #slash: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#slash = root.querySelector(".slash") as HTMLElement;
    this.addEventListener("pointerenter", this.#cut);
    this.addEventListener("focusin", this.#cut);
  }

  #cut = (): void => {
    animateSafe(
      this.#slash,
      [
        { transform: "translateX(-160%) skewX(-24deg)" },
        { transform: "translateX(500%) skewX(-24deg)" },
      ],
      { duration: 380, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
    );
  };
}
