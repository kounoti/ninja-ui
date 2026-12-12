/**
 * 組紐の結び目が選択したボタンへ走り、きゅっと締まって止まる案。
 * ボタンの中身はスロットに残すので、ラベルやページ側のクリック処理を保てます。
 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; --ink: var(--ninja-ink, #17161c); --paper: var(--ninja-paper, #f3ecdf); --indigo: var(--ninja-indigo, #26324f); }
  :host([hidden]) { display: none; }
  .loom { position: relative; display: inline-block; padding-block-start: 0.75rem; }
  .cord { position: absolute; z-index: 2; inset-block-start: 0.35rem; inset-inline: 0.5rem; block-size: 0.35rem; border: 1px solid var(--ink); border-radius: 1rem; background: repeating-linear-gradient(135deg, #c8452c 0 3px, #f3ecdf 3px 6px, #26324f 6px 9px); }
  .knot { position: absolute; z-index: 3; inset-block-start: 0.05rem; inset-inline-start: 0; inline-size: 0.95rem; block-size: 0.95rem; box-sizing: border-box; border: 2px solid var(--paper); border-radius: 50%; background: #c8452c; box-shadow: 0 0 0 2px var(--indigo); translate: -50% 0; transition: inset-inline-start 420ms cubic-bezier(.2, 1.4, .4, 1); pointer-events: none; }
  slot { position: relative; z-index: 1; display: flex; }
  ::slotted(button) { appearance: none; min-block-size: 2.8rem; padding: 0.55em 1em; border: 2px solid var(--ink); border-inline-end-width: 0; border-radius: 0; background: var(--paper); color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; transition: translate 180ms ease, background-color 180ms, color 180ms; }
  ::slotted(button:first-child) { border-radius: 0.45rem 0 0 0.45rem; }
  ::slotted(button:last-child) { border-inline-end-width: 2px; border-radius: 0 0.45rem 0.45rem 0; }
  ::slotted(button[aria-pressed="true"]) { background: var(--indigo); color: var(--paper); translate: 0 2px; }
  ::slotted(button:focus-visible) { position: relative; z-index: 4; outline: 3px solid #c8452c; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) { .knot, ::slotted(button) { transition: none; } }
</style>
<div class="loom" part="loom"><div class="cord" aria-hidden="true"></div><span class="knot" part="knot" aria-hidden="true"></span><slot></slot></div>
`;

export default class SelectButtonKumihimo extends HTMLElement {
  #slot: HTMLSlotElement;
  #knot: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#knot = root.querySelector(".knot") as HTMLElement;
    this.#slot.addEventListener("slotchange", this.#sync);
    this.addEventListener("click", this.#onClick);
    this.addEventListener("keydown", this.#onKeydown);
  }

  connectedCallback(): void {
    this.setAttribute("role", "group");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "表示方法を選ぶ");
    window.addEventListener("resize", this.#sync);
    this.#sync();
  }

  disconnectedCallback(): void {
    window.removeEventListener("resize", this.#sync);
  }

  #buttons(): HTMLButtonElement[] {
    return Array.from(this.querySelectorAll(":scope > button"));
  }

  #sync = (): void => {
    const buttons = this.#buttons();
    if (!buttons.length) return;
    let selected = buttons.findIndex((button) => button.getAttribute("aria-pressed") === "true");
    if (selected < 0) selected = 0;
    buttons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(index === selected));
    });
    const strip = this.#slot.getBoundingClientRect();
    const selectedButton = buttons[selected];
    if (!selectedButton) return;
    const target = selectedButton.getBoundingClientRect();
    this.#knot.style.insetInlineStart = `${target.left - strip.left + target.width / 2}px`;
  };

  #onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("button");
    const buttons = this.#buttons();
    const index = button ? buttons.indexOf(button as HTMLButtonElement) : -1;
    if (index < 0) return;
    buttons.forEach((item, i) => {
      item.setAttribute("aria-pressed", String(i === index));
    });
    this.#sync();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.#knot.animate([{ rotate: "-20deg" }, { rotate: "340deg" }], {
        duration: 360,
        easing: "cubic-bezier(.2, 1.4, .4, 1)",
      });
    }
  };

  #onKeydown = (event: KeyboardEvent): void => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    const buttons = this.#buttons();
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    if (current < 0 || !buttons.length) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? buttons.length - 1
          : (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    const nextButton = buttons[next];
    if (!nextButton) return;
    nextButton.focus();
    nextButton.click();
  };
}
