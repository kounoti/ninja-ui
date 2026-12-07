/**
 * 足あとのパンくず(仮の案)。
 *
 * 道のりの間に足あとが並ぶ。リンクにカーソルを乗せると、下の点が歩くように動く。
 * 中の <ol><li> を読み、リンクはそのまま(本物の <a> のまま)並べ直す。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5em;
    box-sizing: border-box;
    max-inline-size: 1040px;
    margin-inline: auto;
    padding: 0.6em 20px;
    font-size: 0.875rem;
    --ink: var(--ninja-ink, #17161c);
  }
  :host([hidden]) { display: none; }

  ::slotted(*) { padding-block: 0.5em; color: var(--ink); }
  ::slotted(a) {
    color: var(--ninja-indigo, #26324f);
    font-weight: 700;
    text-decoration: none;
    background: radial-gradient(circle, currentColor 1.5px, #0000 2px) 0 100% / 8px 5px repeat-x;
  }
  ::slotted(a:hover), ::slotted(a:focus-visible) { animation: walk 420ms steps(2) infinite; }
  ::slotted(a:focus-visible) {
    outline: 2px solid var(--ninja-vermilion, #c8452c);
    outline-offset: 2px;
  }

  /* 足あと。左右の足を、少しずらして 2 つ */
  ::slotted([data-step]) {
    inline-size: 1.4em;
    block-size: 0.9em;
    padding: 0;
    background:
      radial-gradient(ellipse 0.3em 0.17em at 26% 28%, var(--ink) 98%, #0000) no-repeat,
      radial-gradient(ellipse 0.3em 0.17em at 74% 72%, var(--ink) 98%, #0000) no-repeat;
    opacity: 0.55;
  }

  @keyframes walk { to { background-position: 8px 100%; } }

  @media (prefers-reduced-motion: reduce) {
    ::slotted(a:hover), ::slotted(a:focus-visible) { animation: none; }
  }
</style>
<slot></slot>
`;

export default class BreadcrumbAshiato extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "navigation");
    const items = Array.from(this.querySelectorAll("li"));
    if (items.length === 0) return;

    // <ol><li> をほどいて、リンクと足あとを交互に並べる
    const next: Element[] = [];
    items.forEach((li, i) => {
      if (i > 0) {
        const step = document.createElement("span");
        step.dataset.step = "";
        step.setAttribute("aria-hidden", "true");
        next.push(step);
      }
      const link = li.querySelector("a");
      if (link) {
        next.push(link);
        return;
      }
      const here = document.createElement("span");
      here.textContent = li.textContent?.trim() ?? "";
      const current = li.getAttribute("aria-current");
      if (current) here.setAttribute("aria-current", current);
      next.push(here);
    });
    this.replaceChildren(...next);
  }
}
