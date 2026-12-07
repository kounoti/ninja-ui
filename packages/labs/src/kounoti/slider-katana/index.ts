import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 刀を抜くスライダー(仮の案)。
 *
 * つまみが鍔(つば)になっていて、右へ引くほど、鞘から刃が抜けて現れる。
 * 動かすたびに、刃の上を光が走る。
 * 元の <input type="range"> はそのまま残し、透明にして上に重ねる(mode: wrap)。
 * 操作も、キーボードも、フォームの値も、元の input がそのまま受け持つ。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: block;
    flex: 1 1 8rem;
    min-inline-size: 8rem;
    block-size: 2.75rem;
    --p: 0;
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  /* 元の input を、見えないまま全体に重ねる。押す・引く・キーは、これが受ける */
  ::slotted(input) {
    position: absolute !important;
    inset: 0 !important;
    inline-size: 100% !important;
    block-size: 100% !important;
    margin: 0 !important;
    opacity: 0 !important;
    cursor: pointer;
  }

  /* 鞘 */
  .saya {
    position: absolute;
    inset-inline: 0;
    inset-block-start: calc(50% - 8px);
    block-size: 16px;
    box-sizing: border-box;
    border: 2px solid var(--ink);
    border-radius: 8px;
    background: linear-gradient(#3a3944, var(--ink));
  }

  /* 刃。鞘の左の口から、鍔までの間に現れる */
  .blade {
    position: absolute;
    overflow: hidden;
    inset-inline-start: 2px;
    inset-block-start: calc(50% - 5px);
    inline-size: calc(var(--p) * (100% - 30px) + 14px);
    block-size: 10px;
    border-radius: 5px 0 0 5px;
    background: linear-gradient(#fff, #cfd8dd 45%, #8794a0);
  }
  .glint {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: 28px;
    background: linear-gradient(100deg, #0000, #fff, #0000);
    opacity: 0;
  }

  /* 鍔 */
  .tsuba {
    position: absolute;
    inset-block-start: calc(50% - 15px);
    inset-inline-start: calc(var(--p) * (100% - 30px));
    inline-size: 30px;
    block-size: 30px;
    box-sizing: border-box;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: radial-gradient(var(--ink) 0 22%, var(--ninja-clay, #a9896a) 24%);
    box-shadow: 0 3px 0 var(--ink);
    pointer-events: none;
  }
  :host(:focus-within) .tsuba {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }
</style>
<span class="saya" aria-hidden="true"></span>
<span class="blade" aria-hidden="true"><span class="glint"></span></span>
<span class="tsuba" part="thumb" aria-hidden="true"></span>
<slot></slot>
`;

export default class SliderKatana extends HTMLElement {
  #glint: HTMLElement;
  #blade: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#glint = root.querySelector(".glint") as HTMLElement;
    this.#blade = root.querySelector(".blade") as HTMLElement;
    root.querySelector("slot")?.addEventListener("slotchange", () => this.#sync(false));
    this.addEventListener("input", () => this.#sync(true));
  }

  #sync(moved: boolean): void {
    const input = this.querySelector("input");
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const ratio = max > min ? (Number(input.value) - min) / (max - min) : 0;
    this.style.setProperty("--p", String(Math.min(1, Math.max(0, ratio))));
    if (!moved) return;
    // 刃の上を、光が根元から先へ走る
    animateSafe(
      this.#glint,
      [
        { translate: "-28px 0", opacity: 0.9 },
        { translate: `${this.#blade.offsetWidth}px 0`, opacity: 0 },
      ],
      { duration: 380, easing: "ease-out" },
    );
  }
}
