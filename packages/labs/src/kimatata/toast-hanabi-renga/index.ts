import { animateSafe } from "@ninja-ui/core/shared/motion";

/** ロケットを順番に打ち上げ、空の高い位置で花を開く祝賀トースト。 */
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-grid; justify-items: start; gap: 0.5rem; }
  :host([hidden]) { display: none; }
  :host([wrapping]) .trigger { display: none; }
  .trigger {
    all: unset;
    box-sizing: border-box;
    min-block-size: 2.75rem;
    padding: 0.65em 1.1em;
    border: 1px solid #6d2b24;
    border-radius: 999px;
    background: linear-gradient(135deg, #a8322b, #e18b35);
    color: #fff8df;
    font: inherit;
    font-weight: 750;
    cursor: pointer;
    box-shadow: 0 3px 0 #6d2b24, 0 6px 14px rgb(75 30 18 / 18%);
  }
  .trigger:hover { filter: brightness(1.08); }
  .trigger:active { translate: 0 2px; box-shadow: 0 1px 0 #6d2b24; }
  .trigger:focus-visible { outline: 3px solid #e8ba47; outline-offset: 3px; }
  .message { color: #493324; font-size: 0.92em; }
  .sky {
    position: fixed;
    z-index: 9999;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .rocket, .spark {
    position: absolute;
    left: 0;
    top: 0;
    will-change: transform, opacity;
  }
  .rocket {
    inline-size: 3px;
    block-size: 24px;
    border-radius: 50%;
    background: linear-gradient(to top, transparent, #fff5b0 35%, #ff8b38);
    filter: drop-shadow(0 0 5px #ffe58a);
  }
  .spark {
    inline-size: 7px;
    block-size: 7px;
    border-radius: 50%;
    box-shadow: 0 0 7px currentColor;
  }
  .spark.star { inline-size: 9px; block-size: 9px; clip-path: polygon(50% 0, 62% 36%, 100% 50%, 62% 64%, 50% 100%, 38% 64%, 0 50%, 38% 36%); }
  .message ::slotted(*) { margin: 0; }
  @media (prefers-reduced-motion: reduce) {
    .trigger { transition: none; }
  }
</style>
<button class="trigger" part="trigger" type="button">花火を打ち上げる</button>
<div class="message"><slot></slot></div>
<div class="sky" part="effect" aria-hidden="true"></div>
`;

const COLORS = ["#ffe66d", "#ff704f", "#82e5d1", "#f6f1dc", "#b998ff"];

export default class ToastHanabiRenga extends HTMLElement {
  #sky: HTMLElement;
  #timers: ReturnType<typeof setTimeout>[] = [];
  #nodes = new Set<HTMLElement>();
  #animations = new Set<Animation>();
  #watcher: MutationObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#sky = root.querySelector(".sky") as HTMLElement;
    root
      .querySelector(".trigger")
      ?.addEventListener("click", () => this.celebrate());
    root.querySelector("slot")?.addEventListener("slotchange", this.#setupWrap);
  }

  disconnectedCallback(): void {
    this.#clear();
    this.#watcher?.disconnect();
    this.#watcher = null;
  }

  #setupWrap = (): void => {
    const source = this.firstElementChild as HTMLElement | null;
    if (this.#watcher || this.children.length !== 1 || !source) return;
    this.setAttribute("wrapping", "");
    this.#watcher = new MutationObserver(() => {
      if (source.hidden) this.#clear();
      else this.celebrate();
    });
    this.#watcher.observe(source, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
    if (!source.hidden) this.celebrate();
  };

  celebrate(): void {
    this.#clear();
    this.#sky.hidden = false;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const targets = [0.18, 0.4, 0.63, 0.82];

    targets.forEach((ratio, index) => {
      this.#later(() => {
        const x = width * ratio;
        const y = height * (0.3 + (index % 2) * 0.12);
        this.#launch(x, y, height);
        this.#later(() => this.#burst(x, y), 500);
      }, index * 420);
    });
    this.#later(() => this.#clear(), 2600);
  }

  #launch(x: number, y: number, height: number): void {
    const rocket = this.#addNode("rocket");
    rocket.style.left = `${x}px`;
    rocket.style.top = `${height * 0.92}px`;
    this.#animate(
      rocket,
      [
        { transform: "translateY(0)", opacity: 1 },
        { transform: `translateY(${y - height * 0.92}px)`, opacity: 0.95 },
      ],
      500,
      "cubic-bezier(0.2, 0.72, 0.3, 1)",
    );
  }

  #burst(x: number, y: number): void {
    for (let index = 0; index < 28; index++) {
      const angle = (Math.PI * 2 * index) / 28 + Math.random() * 0.12;
      const distance = 48 + Math.random() * 66;
      const spark = this.#addNode(
        Math.random() > 0.76 ? "spark star" : "spark",
      );
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      const color = COLORS[index % COLORS.length] ?? "#fff5b0";
      spark.style.backgroundColor = color;
      spark.style.color = color;
      this.#animate(
        spark,
        [
          { transform: "translate(-50%, -50%) scale(0.35)", opacity: 1 },
          {
            transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance}px)) scale(1) rotate(90deg)`,
            opacity: 0,
          },
        ],
        950 + Math.random() * 280,
        "cubic-bezier(0.12, 0.62, 0.35, 1)",
      );
    }
  }

  #addNode(className: string): HTMLElement {
    const node = document.createElement("i");
    node.className = className;
    this.#sky.append(node);
    this.#nodes.add(node);
    return node;
  }

  #animate(
    node: HTMLElement,
    frames: Keyframe[],
    duration: number,
    easing: string,
  ): void {
    const animation = animateSafe(node, frames, {
      duration,
      easing,
      fill: "forwards",
    });
    if (!animation) {
      this.#later(() => this.#removeNode(node), 650);
      return;
    }
    this.#animations.add(animation);
    animation.onfinish = () => {
      this.#animations.delete(animation);
      this.#removeNode(node);
    };
  }

  #later(callback: () => void, delay: number): void {
    this.#timers.push(setTimeout(callback, delay));
  }

  #removeNode(node: HTMLElement): void {
    node.remove();
    this.#nodes.delete(node);
  }

  #clear(): void {
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers = [];
    for (const animation of this.#animations) animation.cancel();
    this.#animations.clear();
    for (const node of this.#nodes) node.remove();
    this.#nodes.clear();
    this.#sky.replaceChildren();
    this.#sky.hidden = true;
  }
}
