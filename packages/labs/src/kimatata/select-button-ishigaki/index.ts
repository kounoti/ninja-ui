/**
 * 石垣の一つを押し込むと、その衝撃が隣へ伝わって小さく揺れる案。
 * 選択中のボタンは沈んだ段差を保ち、動きがなくても選択がわかります。
 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-block; --ink: var(--ninja-ink, #17161c); --paper: var(--ninja-paper, #f3ecdf); --moss: var(--ninja-moss, #596451); }
  :host([hidden]) { display: none; }
  .wall { display: flex; align-items: stretch; gap: 3px; padding: 4px; border: 2px solid var(--ink); background: #b6a98f; box-shadow: 0 5px 0 var(--ink); }
  ::slotted(button) { appearance: none; position: relative; min-block-size: 3rem; min-inline-size: 4rem; padding: 0.65em 1em; border: 2px solid var(--ink); border-radius: 2px; background: #d3c7ae; color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; box-shadow: inset 0 2px 0 #fff8, 0 3px 0 #756b59; transition: translate 130ms ease-out, box-shadow 130ms ease-out, background-color 130ms; }
  ::slotted(button[aria-pressed="true"]) { translate: 0 3px; background: var(--moss); color: var(--paper); box-shadow: inset 0 3px 5px #17161c66, 0 0 0 transparent; }
  ::slotted(button:focus-visible) { z-index: 1; outline: 3px solid #c8452c; outline-offset: 3px; }
  @media (max-width: 30rem) { .wall { inline-size: max-content; max-inline-size: calc(100vw - 2rem); overflow-x: auto; } }
  @media (prefers-reduced-motion: reduce) { ::slotted(button) { transition: none; } }
</style>
<div class="wall" part="wall"><slot></slot></div>
`;

export default class SelectButtonIshigaki extends HTMLElement {
  #slot: HTMLSlotElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#slot.addEventListener("slotchange", this.#sync);
    this.addEventListener("click", this.#onClick);
    this.addEventListener("keydown", this.#onKeydown);
  }

  connectedCallback(): void {
    this.setAttribute("role", "group");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "表示方法を選ぶ");
    this.#sync();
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
  };

  #onClick = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("button") as HTMLButtonElement | null;
    const buttons = this.#buttons();
    const index = button ? buttons.indexOf(button) : -1;
    if (index < 0) return;
    const selectedButton = buttons[index];
    if (!selectedButton) return;
    buttons.forEach((item, i) => {
      item.setAttribute("aria-pressed", String(i === index));
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    selectedButton.animate(
      [
        { translate: "0 -5px", scale: "1.02" },
        { translate: "0 4px", scale: ".98", offset: 0.55 },
        { translate: "0 3px", scale: "1" },
      ],
      { duration: 300, easing: "cubic-bezier(.2, .8, .2, 1)" },
    );
    [index - 1, index + 1].forEach((neighbor, distance) => {
      if (buttons[neighbor])
        buttons[neighbor].animate(
          [
            { translate: "0 0" },
            { translate: `0 ${distance === 0 ? 1 : -1}px` },
            { translate: "0 0" },
          ],
          { duration: 240, delay: 55, easing: "ease-out" },
        );
    });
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
