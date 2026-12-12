/**
 * 閂が選んだ区画まで滑り、かちっと収まる案。
 * 閂が移動するだけでなく、選択区画に朱色の印を残します。
 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; --ink: var(--ninja-ink, #17161c); --paper: var(--ninja-paper, #f3ecdf); --indigo: var(--ninja-indigo, #26324f); }
  :host([hidden]) { display: none; }
  .gate { position: relative; display: inline-block; padding-block-end: 0.65rem; }
  .frame { position: absolute; inset: 0 0 0.65rem; border: 3px double var(--ink); border-radius: 3px; pointer-events: none; }
  .bolt { position: absolute; z-index: 2; inset-block-end: 0.2rem; inset-inline-start: 0; inline-size: 1rem; block-size: 0.48rem; border: 2px solid var(--paper); border-radius: 2px; background: #c8452c; box-shadow: 0 0 0 2px var(--ink), 0 3px 0 var(--ink); translate: -50% 0; transition: inset-inline-start 360ms cubic-bezier(.2, 1.3, .3, 1), inline-size 260ms ease; pointer-events: none; }
  slot { position: relative; z-index: 1; display: flex; margin: 0.25rem; }
  ::slotted(button) { appearance: none; min-block-size: 3rem; padding: 0.6em 1.1em; border: 0; border-inline-end: 1px solid #17161c44; border-radius: 0; background: var(--paper); color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; transition: background-color 180ms, color 180ms; }
  ::slotted(button:first-child) { border-radius: 2px 0 0 2px; }
  ::slotted(button:last-child) { border-inline-end: 0; border-radius: 0 2px 2px 0; }
  ::slotted(button[aria-pressed="true"]) { background: var(--indigo); color: var(--paper); }
  ::slotted(button:focus-visible) { position: relative; z-index: 3; outline: 3px solid #c8452c; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) { .bolt, ::slotted(button) { transition: none; } }
</style>
<div class="gate" part="gate"><div class="frame" aria-hidden="true"></div><span class="bolt" part="bolt" aria-hidden="true"></span><slot></slot></div>
`;

export default class SelectButtonKannuki extends HTMLElement {
  #slot: HTMLSlotElement;
  #bolt: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#bolt = root.querySelector(".bolt") as HTMLElement;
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
    const slotRect = this.#slot.getBoundingClientRect();
    const selectedButton = buttons[selected];
    if (!selectedButton) return;
    const buttonRect = selectedButton.getBoundingClientRect();
    this.#bolt.style.insetInlineStart = `${buttonRect.left - slotRect.left + buttonRect.width / 2}px`;
    this.#bolt.style.inlineSize = `${Math.max(14, buttonRect.width * 0.42)}px`;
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
      this.#bolt.animate([{ scaleX: 0.7 }, { scaleX: 1.12, offset: 0.7 }, { scaleX: 1 }], {
        duration: 260,
        easing: "cubic-bezier(.2, 1.3, .3, 1)",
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
