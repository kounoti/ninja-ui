import { animateSafe, DURATION, EASE } from "@ninja-ui/core/shared/motion";

/**
 * どんでん返しのダイアログ(仮の案)。
 *
 * からくり屋敷の回る壁のように、横に回って現れ、回って消える。
 *
 * 使い方は 2 通り。
 *   1. 中に <dialog> がある時 … その dialog をそのまま使い、開閉の動きだけを足す(mode: wrap)
 *   2. 中に <dialog> が無い時 … 「開く」ボタンと dialog を自分で用意し、中身を入れる
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: block; }
  :host([hidden]) { display: none; }

  .opener, .close {
    all: unset;
    box-sizing: border-box;
    padding: 0.6em 1.2em;
    border-radius: 4px;
    background: var(--ninja-indigo, #26324f);
    color: var(--ninja-paper, #f3ecdf);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  /* all: unset は hidden の既定の非表示も消すので、書き戻す */
  .opener[hidden] { display: none; }
  .opener:focus-visible, .close:focus-visible {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 3px;
  }

  dialog {
    box-sizing: border-box;
    inline-size: min(26rem, calc(100vw - 2rem));
    padding: 1.4rem;
    border: 2px solid var(--ninja-ink, #17161c);
    border-radius: 4px;
    background: var(--ninja-paper, #f3ecdf);
    color: var(--ninja-ink, #17161c);
  }
  dialog::backdrop { background: rgb(23 22 28 / 55%); }
  dialog form { margin: 1rem 0 0; text-align: end; }
</style>
<slot></slot>
<button class="opener" part="opener" type="button" hidden>開く</button>
<dialog part="dialog">
  <div class="body"></div>
  <form method="dialog"><button class="close" type="submit">閉じる</button></form>
</dialog>
`;

const TURN_IN: Keyframe[] = [
  { transform: "perspective(900px) rotateY(-100deg)", opacity: 0.2 },
  { transform: "perspective(900px) rotateY(10deg)", opacity: 1, offset: 0.7 },
  { transform: "perspective(900px) rotateY(0deg)", opacity: 1 },
];

const TURN_OUT: Keyframe[] = [
  { transform: "perspective(900px) rotateY(0deg)", opacity: 1 },
  { transform: "perspective(900px) rotateY(100deg)", opacity: 0.2 },
];

export default class DialogDonden extends HTMLElement {
  #slot: HTMLSlotElement;
  #opener: HTMLButtonElement;
  #own: HTMLDialogElement;
  #body: HTMLElement;
  #enhanced = new WeakSet<HTMLDialogElement>();

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#opener = root.querySelector(".opener") as HTMLButtonElement;
    this.#own = root.querySelector("dialog") as HTMLDialogElement;
    this.#body = root.querySelector(".body") as HTMLElement;

    this.#slot.addEventListener("slotchange", this.#setup);
    this.#opener.addEventListener("click", () => this.#own.showModal());
    this.#enhance(this.#own);
  }

  /** 中に dialog があるかどうかで、使い方を決める */
  #setup = (): void => {
    const given = this.querySelector<HTMLDialogElement>(":scope > dialog");
    if (given) {
      this.#opener.hidden = true;
      this.#enhance(given);
      return;
    }
    if (this.#slot.parentElement !== this.#body && this.childNodes.length > 0) {
      this.#body.append(this.#slot);
      this.#opener.hidden = false;
    }
  };

  /** dialog に、回って現れる動きと、回って消える動きを足す */
  #enhance(dialog: HTMLDialogElement): void {
    if (this.#enhanced.has(dialog)) return;
    this.#enhanced.add(dialog);

    new MutationObserver(() => {
      if (!dialog.open) return;
      animateSafe(dialog, TURN_IN, { duration: DURATION.travel, easing: EASE.glide });
    }).observe(dialog, { attributes: true, attributeFilter: ["open"] });

    let closing = false;
    const closeWithTurn = (event: Event): void => {
      if (closing) return;
      const out = animateSafe(dialog, TURN_OUT, { duration: 260, easing: "ease-in" });
      if (!out) return;
      event.preventDefault();
      closing = true;
      out.addEventListener("finish", () => {
        closing = false;
        dialog.close();
      });
    };

    dialog.addEventListener("submit", (event) => {
      const form = event.target as HTMLFormElement;
      if (form.getAttribute("method") === "dialog") closeWithTurn(event);
    });
    dialog.addEventListener("cancel", closeWithTurn);
  }
}
