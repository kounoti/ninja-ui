import { animateSafe } from "@ninja-ui/core/shared/motion";

/**
 * 手裏剣の評価(仮の案)。
 *
 * 画面に入ると、点の数だけ手裏剣が順に飛んできて、並んで刺さる。カーソルを乗せると、もう一度。
 * 点は `data-value`(無ければ、中の ★ の数)から読む。見せるだけで、選ぶ働きは無い。
 */

const BLADE = "M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z";
const MAX = 5;

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-flex; gap: 0.2em; vertical-align: middle; }
  :host([hidden]) { display: none; }
  svg { inline-size: 1.25em; block-size: 1.25em; overflow: visible; }
  path { fill: var(--ninja-clay, #a9896a); opacity: 0.35; }
  .on path { fill: var(--ninja-ink, #17161c); opacity: 1; }
  circle { fill: var(--ninja-paper, #f3ecdf); }
</style>
${`<svg viewBox="-24 -24 48 48" aria-hidden="true"><path d="${BLADE}" /><circle r="3.5" /></svg>`.repeat(MAX)}
`;

export default class RatingShuriken extends HTMLElement {
  #blades: SVGElement[];
  #watcher: IntersectionObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#blades = Array.from(root.querySelectorAll("svg"));
    this.addEventListener("pointerenter", this.#throw);
  }

  connectedCallback(): void {
    const stars = this.textContent?.match(/★/g)?.length ?? 0;
    const value = Math.min(MAX, Number(this.dataset.value) || stars);
    this.#blades.forEach((blade, i) => {
      blade.classList.toggle("on", i < value);
    });
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "img");
      this.setAttribute("aria-label", `${MAX}点中${value}点`);
    }
    // 画面に入った時に 1 回だけ飛ばす
    if (typeof IntersectionObserver !== "function") return;
    this.#watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      this.#throw();
      this.#watcher?.disconnect();
    });
    this.#watcher.observe(this);
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
  }

  #throw = (): void => {
    this.#blades
      .filter((blade) => blade.classList.contains("on"))
      .forEach((blade, i) => {
        animateSafe(
          blade,
          [
            { translate: "-46px -14px", rotate: "-720deg", opacity: 0 },
            { translate: "2px 0", rotate: "20deg", opacity: 1, offset: 0.8 },
            { translate: "0 0", rotate: "0deg", opacity: 1 },
          ],
          { duration: 420, delay: i * 110, easing: "ease-out", fill: "backwards" },
        );
      });
  };
}
