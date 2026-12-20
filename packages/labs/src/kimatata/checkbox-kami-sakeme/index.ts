/**
 * 紙のチェックボックス「checkbox-kami-sakeme」。
 * 選ぶと紙に穴が開き、ちぎれた紙片がほどけて飛ぶ。
 * tear / punch / fray で、穴の開き方を触り比べられます。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.65em;
    min-block-size: 2.75rem;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    --ink: var(--ninja-ink, #201408);
    --paper: var(--ninja-paper, #f3ead8);
    --tear: var(--ninja-vermilion, #c7483b);
  }
  :host([hidden]) {
    display: none;
  }
  ::slotted(input[type="checkbox"]) {
    position: absolute !important;
    inline-size: 1px !important;
    block-size: 1px !important;
    margin: 0 !important;
    padding: 0 !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
  .body {
    flex: none;
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 1.55em;
    block-size: 1.55em;
    border: 2px solid var(--ink);
    background: var(--paper);
    box-shadow: 2px 2px 0 color-mix(in srgb, var(--ink) 28%, transparent);
    overflow: hidden;
  }
  .hole {
    position: absolute;
    inset: 18%;
    border-radius: 50%;
    background: var(--ink);
    box-shadow: inset 0 1px 2px #0008;
    clip-path: polygon(50% 0, 62% 13%, 83% 8%, 86% 30%, 100% 48%, 84% 63%, 92% 87%, 66% 86%, 48% 100%, 35% 82%, 12% 91%, 15% 66%, 0 49%, 17% 34%, 8% 12%, 35% 17%);
    scale: 0;
  }
  .scrap {
    position: absolute;
    inset: 12% 24% 28% 20%;
    background: var(--paper);
    clip-path: polygon(0 0, 100% 14%, 72% 34%, 100% 53%, 61% 64%, 82% 100%, 35% 79%, 10% 100%, 22% 55%);
    transform-origin: 70% 70%;
    opacity: 0;
  }
  :host([checked]) .hole {
    scale: 1;
    animation: open-hole 300ms cubic-bezier(0.2, 1.5, 0.4, 1) both;
  }
  :host([checked]) .scrap {
    animation: tear-away 320ms cubic-bezier(0.2, 0.7, 0.3, 1) both;
  }
  :host(:focus-within) .body {
    outline: 3px solid var(--tear);
    outline-offset: 3px;
  }
  ::slotted(input[type="checkbox"]:focus-visible) {
    outline: none;
  }
  :host([variant="punch"]) .hole {
    clip-path: circle(48%);
    inset: 15%;
  }
  :host([variant="punch"]) .scrap {
    display: none;
  }
  :host([variant="fray"]) .hole {
    inset: 8%;
    clip-path: polygon(46% 0, 57% 23%, 82% 4%, 77% 31%, 100% 39%, 79% 54%, 96% 79%, 67% 72%, 56% 100%, 41% 76%, 15% 95%, 24% 65%, 0 52%, 24% 40%, 9% 12%, 38% 27%);
  }
  :host([variant="fray"]) .scrap {
    inset: 20% 5% 13% 42%;
    rotate: 18deg;
  }
  @keyframes open-hole {
    0% { scale: 0; }
    68% { scale: 1.18; }
    100% { scale: 1; }
  }
  @keyframes tear-away {
    0% { opacity: 1; translate: 0 0; rotate: 0deg; scale: 1; }
    100% { opacity: 0; translate: 9px -8px; rotate: 24deg; scale: 0.35; }
  }
  @media (prefers-reduced-motion: reduce) {
    :host([checked]) .hole {
      animation: none;
      scale: 1;
    }
    :host([checked]) .scrap {
      animation: none;
      opacity: 0;
    }
  }
</style>
<span class="body" part="box" aria-hidden="true"><span class="hole"></span><span class="scrap"></span></span>
<span part="label"><slot></slot></span>
`;

export default class CheckboxKamiSakeme extends HTMLElement {
  #input: HTMLInputElement | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open" }).append(template.content.cloneNode(true));
    this.addEventListener("click", this.#onClick);
  }

  connectedCallback(): void {
    this.#input = this.querySelector('input[type="checkbox"]');
    if (this.#input) {
      this.#input.addEventListener("change", this.#sync);
      if (!this.#input.hasAttribute("aria-label")) {
        const label = this.textContent?.trim();
        if (label) this.#input.setAttribute("aria-label", label);
      }
    }
    this.#sync();
  }

  disconnectedCallback(): void {
    this.#input?.removeEventListener("change", this.#sync);
  }

  #onClick = (event: Event): void => {
    if (event.target !== this.#input) this.#input?.click();
  };

  #sync = (): void => {
    this.toggleAttribute("checked", Boolean(this.#input?.checked));
  };
}
