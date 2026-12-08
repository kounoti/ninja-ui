import { animateSafe } from "@ninja-ui/core/shared/motion";

/** 花火と紙吹雪の祝賀演出を、variantで切り替える試作。 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { display: inline-grid; justify-items: start; gap: 0.5rem; }
  :host([hidden]) { display: none; }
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
  :host([variant="shower"]) .trigger {
    border-color: #294c48;
    border-radius: 0.65rem;
    background: linear-gradient(120deg, #126b65, #238f80);
    box-shadow: 0 3px 0 #17423e, 0 6px 14px rgb(18 70 62 / 18%);
  }
  :host([variant="shower"]) .trigger:active { box-shadow: 0 1px 0 #17423e; }
  :host([variant="shower"]) .trigger:focus-visible { outline-color: #f1c84b; }
  .message { color: #493324; font-size: 0.92em; }
  :host([variant="shower"]) .message { color: #29423d; }
  .sky {
    position: fixed;
    z-index: 9999;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .rocket, .spark, .confetti, .pop {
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
  .spark.star {
    inline-size: 9px;
    block-size: 9px;
    clip-path: polygon(50% 0, 62% 36%, 100% 50%, 62% 64%, 50% 100%, 38% 64%, 0 50%, 38% 36%);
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
  .message ::slotted(*) { margin: 0; }
  @media (prefers-reduced-motion: reduce) {
    .trigger { transition: none; }
  }
</style>
<button class="trigger" part="trigger" type="button">花火を打ち上げる</button>
<div class="message"><slot></slot></div>
<div class="sky" part="effect" aria-hidden="true"></div>
`;

const FIREWORK_COLORS = ["#ffe66d", "#ff704f", "#82e5d1", "#f6f1dc", "#b998ff"];
const CONFETTI_COLORS = [
  "#ff625e",
  "#ffd44f",
  "#58c9b0",
  "#8d7bff",
  "#f7f0db",
  "#ff9b48",
];

export default class ConfettiCelebration extends HTMLElement {
  static observedAttributes = ["variant"];

  #sky: HTMLElement;
  #trigger: HTMLButtonElement;
  #timers: ReturnType<typeof setTimeout>[] = [];
  #nodes = new Set<HTMLElement>();
  #animations = new Set<Animation>();

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#sky = root.querySelector(".sky") as HTMLElement;
    this.#trigger = root.querySelector(".trigger") as HTMLButtonElement;
    this.#trigger.addEventListener("click", () => this.celebrate());
  }

  connectedCallback(): void {
    this.#syncVariant();
  }

  attributeChangedCallback(): void {
    this.#syncVariant();
  }

  disconnectedCallback(): void {
    this.#clear();
  }

  celebrate(): void {
    this.#clear();
    this.#sky.hidden = false;
    if (this.getAttribute("variant") === "shower") this.#startShower();
    else this.#startRockets();
  }

  #syncVariant(): void {
    if (!this.#trigger) return;
    this.#trigger.textContent =
      this.getAttribute("variant") === "shower"
        ? "紙吹雪で祝う"
        : "花火を打ち上げる";
  }

  #startRockets(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const targets = [0.42, 0.5, 0.58, 0.46, 0.54, 0.5];

    targets.forEach((ratio, index) => {
      this.#later(() => {
        const x = width * ratio;
        const y = height * (0.24 + (index % 3) * 0.08);
        this.#launch(x, y, height);
        this.#later(() => this.#burst(x, y), 500);
      }, index * 330);
    });
    this.#later(() => this.#clear(), 3500);
  }

  #startShower(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const fountains = [0.4, 0.46, 0.54, 0.6, 0.43, 0.57, 0.5];

    fountains.forEach((ratio, wave) => {
      this.#later(
        () => this.#fountain(width * ratio, height * 0.94, wave),
        wave * 240,
      );
    });
    this.#later(() => this.#clear(), 3800);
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
    for (let index = 0; index < 36; index++) {
      const angle = (Math.PI * 2 * index) / 36 + Math.random() * 0.12;
      const distance = 48 + Math.random() * 66;
      const spark = this.#addNode(
        Math.random() > 0.76 ? "spark star" : "spark",
      );
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      const color =
        FIREWORK_COLORS[index % FIREWORK_COLORS.length] ?? "#fff5b0";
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

    for (let index = 0; index < 28; index++) {
      const fan = (index / 27) * Math.PI * 0.82 + Math.PI * 0.09;
      const direction = wave % 2 === 0 ? -1 : 1;
      const dx = Math.cos(fan) * (40 + Math.random() * 90) * direction;
      const dy = -Math.sin(fan) * (180 + Math.random() * 190);
      const confetti = this.#addNode(
        Math.random() > 0.72 ? "confetti dot" : "confetti",
      );
      confetti.style.left = `${x}px`;
      confetti.style.top = `${y}px`;
      confetti.style.backgroundColor =
        CONFETTI_COLORS[(index + wave) % CONFETTI_COLORS.length] ?? "#fff1a3";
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
