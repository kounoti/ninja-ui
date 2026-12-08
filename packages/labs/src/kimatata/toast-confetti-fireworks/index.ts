import { animateSafe } from "@ninja-ui/core/shared/motion";

/** 左右の噴水から紙吹雪を連射し、空に広がるファンファーレ風の祝賀トースト。 */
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
    border: 1px solid #294c48;
    border-radius: 0.65rem;
    background: linear-gradient(120deg, #126b65, #238f80);
    color: #fff9db;
    font: inherit;
    font-weight: 750;
    cursor: pointer;
    box-shadow: 0 3px 0 #17423e, 0 6px 14px rgb(18 70 62 / 18%);
  }
  .trigger:hover { filter: brightness(1.08); }
  .trigger:active { translate: 0 2px; box-shadow: 0 1px 0 #17423e; }
  .trigger:focus-visible { outline: 3px solid #f1c84b; outline-offset: 3px; }
  .message { color: #29423d; font-size: 0.92em; }
  .sky {
    position: fixed;
    z-index: 9999;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .confetti, .pop {
    position: absolute;
    left: 0;
    top: 0;
    will-change: transform, opacity;
  }
  .confetti {
    inline-size: 9px;
    block-size: 14px;
    border-radius: 2px;
    box-shadow: 0 1px 2px rgb(0 0 0 / 18%);
  }
  .confetti.dot { inline-size: 8px; block-size: 8px; border-radius: 50%; }
  .pop {
    inline-size: 12px;
    block-size: 12px;
    border: 2px solid #fff1a3;
    border-radius: 50%;
    box-shadow: 0 0 18px 8px rgb(255 211 93 / 58%);
  }
</style>
<button class="trigger" part="trigger" type="button">紙吹雪で祝う</button>
<div class="message"><slot></slot></div>
<div class="sky" part="effect" aria-hidden="true"></div>
`;

const COLORS = [
  "#ff625e",
  "#ffd44f",
  "#58c9b0",
  "#8d7bff",
  "#f7f0db",
  "#ff9b48",
];

export default class ToastConfettiFireworks extends HTMLElement {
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
    const fountains = [0.12, 0.34, 0.66, 0.88, 0.22, 0.78];

    fountains.forEach((ratio, wave) => {
      this.#later(
        () => this.#fountain(width * ratio, height * 0.94, wave),
        wave * 260,
      );
    });
    this.#later(() => this.#clear(), 3300);
  }

  #fountain(x: number, y: number, wave: number): void {
    const pop = this.#addNode("pop");
    pop.style.left = `${x}px`;
    pop.style.top = `${y}px`;
    this.#animate(
      pop,
      [
        { transform: "translate(-50%, -50%) scale(0.2)", opacity: 0.9 },
        { transform: "translate(-50%, -50%) scale(2.2)", opacity: 0 },
      ],
      420,
      "ease-out",
    );

    for (let index = 0; index < 24; index++) {
      const fan = (index / 23) * Math.PI * 0.82 + Math.PI * 0.09;
      const direction = wave % 2 === 0 ? -1 : 1;
      const dx = Math.cos(fan) * (100 + Math.random() * 145) * direction;
      const dy = -Math.sin(fan) * (150 + Math.random() * 180);
      const confetti = this.#addNode(
        Math.random() > 0.72 ? "confetti dot" : "confetti",
      );
      confetti.style.left = `${x}px`;
      confetti.style.top = `${y}px`;
      confetti.style.backgroundColor =
        COLORS[(index + wave) % COLORS.length] ?? "#fff1a3";
      const fall = 90 + Math.random() * 110;
      this.#animate(
        confetti,
        [
          {
            transform: "translate(-50%, -50%) rotate(0deg) scale(0.5)",
            opacity: 1,
          },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${180 + Math.random() * 360}deg) scale(1)`,
            opacity: 1,
            offset: 0.58,
          },
          {
            transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + fall}px)) rotate(${540 + Math.random() * 360}deg) scale(0.8)`,
            opacity: 0,
          },
        ],
        1500 + Math.random() * 550,
        "cubic-bezier(0.18, 0.68, 0.32, 1)",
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
      this.#later(() => this.#removeNode(node), 700);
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
