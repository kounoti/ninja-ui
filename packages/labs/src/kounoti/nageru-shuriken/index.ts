import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 手裏剣を投げる部品(仮の案)。
 *
 * 包んだ物のどこかを押すと、近い方の横の端から手裏剣が飛んできて、押した所に刺さる。
 * 手裏剣は、回りながら弧を描いて落ちる。刺さると、包んだ物が小さく揺れる。
 * 刺さった手裏剣は、しばらくすると消える。
 * 手裏剣は見た目だけで、押した操作は、そのまま下の物に届く。
 *
 * 属性:
 * - `variant`: juji(既定。十字手裏剣)、happo(八方手裏剣)
 * - `size`: 手裏剣の大きさ(px。既定 26)
 * - `speed`: 飛んで刺さるまでの時間(ms。既定 240)
 * - `stay`: 刺さってから消えるまでの時間(ms。既定 5000)。0 を書くと、消えずに残る
 * - `max`: 同時に残す数(既定 12)。超えると、古い物から消える
 * - `scope="page"`: この部品の中だけでなく、ページのどこを押しても投げる。
 *   刺さるのは、この部品の箱の中だけ。画面いっぱいに重ねて使う時のための物
 *   (`position: fixed; inset: 0; pointer-events: none` を、この部品に書く)。
 *   この時、揺らす物は包んでいないので、揺らしたい物は `hit` を聞いて自分で揺らす
 * - `no-shake`: 刺さった時に、包んだ物を揺らさない
 * - `always`: ボタンやリンク、入力欄の上でも投げる(書かなければ、投げない)
 * - `disabled`: 投げない
 *
 * メソッド: `throwAt(x, y)`(この部品の左上からの位置へ投げる)、`clear()`(刺さった物を全部消す)。
 * イベント: `throw`(投げた)、`hit`(刺さった)。どちらも `detail.x`・`detail.y` に位置が入る。
 *
 * 外から変えられる所:
 * - `--ninja-ink`(刃の色)、`--ninja-paper`(真ん中の穴の色)
 * - `--shuriken-layer`(手裏剣を重ねる順。既定 1)
 * - part: `shuriken`
 *
 * 「動きを減らす」の時は、飛ばさずに、刺さった形だけを出す。揺れも出さない。
 * 個別に手裏剣を投げさせたくない物には、`data-no-shuriken` を書く(`always` の時は、これも見ない)。
 */

const FLIGHT_MS = 240;
const SIZE_PX = 26;
const MAX = 12;
const STAY_MS = 5000;
/** 消える時にかける時間。CSS の .gone と合わせる */
const FADE_MS = 300;
/** 揺れる時間。CSS の .shake と合わせる */
const SHAKE_MS = 160;
/** 飛んでいる間に回る角度 */
const SPIN_DEG = 917;

const CONTROLS =
  "a[href], button, input, select, textarea, label, summary, [role='button'], [role='link'], [contenteditable], [data-no-shuriken]";

/** 刃が count 枚の手裏剣の形。外の先と、内のくびれを交互に結ぶ */
function blades(count: number, inner: number): string {
  const points: string[] = [];
  for (let i = 0; i < count * 2; i++) {
    const r = i % 2 === 0 ? 10 : inner;
    const angle = (i * Math.PI) / count - Math.PI / 2;
    points.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return points.join(" ");
}

const SHAPES = {
  juji: `<polygon points="${blades(4, 3)}"/><circle r="1.6"/>`,
  happo: `<polygon points="${blades(8, 5)}"/><circle r="1.6"/>`,
} as const;

/**
 * 飛び始める位置。近い方の横の端の外で、狙う所より 30〜90px 上。
 * roll は 0 以上 1 未満の数。
 */
export function startFor(
  x: number,
  y: number,
  width: number,
  size: number,
  roll: number,
): { x: number; y: number } {
  const fromLeft = x < width / 2;
  return {
    x: fromLeft ? -size : width + size,
    y: y - 30 - roll * 60,
  };
}

/**
 * 押した所が、操作する物(ボタン、リンク、入力欄など)の上か。
 * path は、押された要素から外へ向かう並び。within があれば、その手前までを見る。
 */
export function isControl(path: EventTarget[], within: Element | null): boolean {
  for (const node of path) {
    if (node === within) return false;
    if (node instanceof Element && node.matches(CONTROLS)) return true;
  }
  return false;
}

/** 押した位置。キーボードなどで押した時は位置が無いので、押した物の真ん中にする */
function pressPoint(event: MouseEvent): { x: number; y: number } {
  const target = event.composedPath()[0];
  const noPoint = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
  if (noPoint && target instanceof Element) {
    const box = target.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }
  return { x: event.clientX, y: event.clientY };
}

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: block;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
  }
  :host([hidden]) { display: none; }

  .sky {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: var(--shuriken-layer, 1);
    direction: ltr;
  }
  .star {
    position: absolute;
    left: var(--x);
    top: var(--y);
    inline-size: var(--size);
    block-size: var(--size);
    margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
    transition: opacity ${FADE_MS}ms ease-out;
  }
  .drop { display: block; inline-size: 100%; block-size: 100%; }
  .star svg {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
    rotate: var(--turn);
  }
  .star polygon { fill: var(--ink); }
  .star circle { fill: var(--paper); }
  .star.gone { opacity: 0; }

  /* 横は同じ速さで進み、縦は加速して落ちる。重ねると、弧になる */
  .star.fly { animation: fly-x var(--ms) linear both; }
  .star.fly .drop { animation: fly-y var(--ms) cubic-bezier(0.33, 0, 0.67, 0.33) both; }
  .star.fly svg { animation: spin var(--ms) linear both; }

  .body.shake { animation: shake ${SHAKE_MS}ms linear; }

  @keyframes fly-x { from { translate: var(--dx) 0; } to { translate: 0 0; } }
  @keyframes fly-y { from { translate: 0 var(--dy); } to { translate: 0 0; } }
  @keyframes spin { from { rotate: 0deg; } to { rotate: ${SPIN_DEG}deg; } }
  @keyframes shake {
    0%, 100% { translate: 0 0; }
    25% { translate: 3px -2px; }
    50% { translate: -3px 2px; }
    75% { translate: 2px 1px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .star.fly, .star.fly .drop, .star.fly svg, .body.shake { animation: none; }
    .star { transition: none; }
  }
</style>
<div class="body"><slot></slot></div>
<div class="sky" aria-hidden="true"></div>
`;

export default class NageruShuriken extends HTMLElement {
  static observedAttributes = ["scope"];

  /** 0 以上 1 未満の数を返す。飛ぶ向きと、刺さった時の傾きに使う。検査の時に差し替える */
  random: () => number = Math.random;

  #sky: HTMLElement;
  #body: HTMLElement;
  #timers = new Set<ReturnType<typeof setTimeout>>();
  #listening: EventTarget | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#sky = root.querySelector(".sky") as HTMLElement;
    this.#body = root.querySelector(".body") as HTMLElement;
  }

  connectedCallback(): void {
    this.#listen();
  }

  disconnectedCallback(): void {
    this.#listening?.removeEventListener("click", this.#onClick);
    this.#listening = undefined;
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers.clear();
    // 消す予約も止めたので、残っている手裏剣は、ここで片付ける
    this.#sky.replaceChildren();
    this.#body.classList.remove("shake");
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#listen();
  }

  /** この部品の左上から (x, y) の位置へ、手裏剣を投げる */
  throwAt(x: number, y: number): void {
    if (!this.isConnected) return;
    const size = this.#number("size", SIZE_PX);
    const ms = this.#number("speed", FLIGHT_MS);
    const width = this.getBoundingClientRect().width || this.offsetWidth;
    const from = startFor(x, y, width, size, this.random());
    const turn = Math.round(this.random() * 86);

    const star = document.createElement("span");
    star.className = `star ${this.getAttribute("variant") === "happo" ? "happo" : "juji"}`;
    star.setAttribute("part", "shuriken");
    star.innerHTML = `<span class="drop"><svg viewBox="-10 -10 20 20">${star.classList.contains("happo") ? SHAPES.happo : SHAPES.juji}</svg></span>`;
    star.style.setProperty("--x", `${x}px`);
    star.style.setProperty("--y", `${y}px`);
    star.style.setProperty("--size", `${size}px`);
    star.style.setProperty("--ms", `${ms}ms`);
    star.style.setProperty("--dx", `${from.x - x}px`);
    star.style.setProperty("--dy", `${from.y - y}px`);
    star.style.setProperty("--turn", `${turn}deg`);
    this.#sky.append(star);
    this.#trim();
    this.dispatchEvent(new CustomEvent("throw", { bubbles: true, detail: { x, y } }));

    const still = prefersReducedMotion();
    const land = (): void => {
      // 飛んでいる間に消された時は、刺さらない
      if (!star.isConnected || star.classList.contains("gone")) return;
      star.classList.remove("fly");
      star.classList.add("stuck");
      if (!still) this.#shake();
      const stay = this.#stay();
      if (stay > 0) this.#after(stay, () => this.#fade(star));
      this.dispatchEvent(new CustomEvent("hit", { bubbles: true, detail: { x, y } }));
    };
    if (still) {
      land();
      return;
    }
    star.classList.add("fly");
    this.#after(ms, land);
  }

  /** 刺さっている手裏剣を、全部消す */
  clear(): void {
    this.#sky.replaceChildren();
  }

  #onClick = (event: Event): void => {
    if (this.hasAttribute("disabled") || !(event instanceof MouseEvent)) return;
    const page = this.#page();
    if (!this.hasAttribute("always") && isControl(event.composedPath(), page ? null : this)) return;
    const box = this.getBoundingClientRect();
    const point = pressPoint(event);
    const x = point.x - box.left;
    const y = point.y - box.top;
    if (page && (x < 0 || y < 0 || x > box.width || y > box.height)) return;
    this.throwAt(x, y);
  };

  #page(): boolean {
    return (this.getAttribute("scope") ?? "").trim().toLowerCase() === "page";
  }

  /** 押下を見る相手を、scope に合わせて付け替える */
  #listen(): void {
    const target = this.#page() ? this.ownerDocument : this;
    if (this.#listening === target) return;
    this.#listening?.removeEventListener("click", this.#onClick);
    target.addEventListener("click", this.#onClick);
    this.#listening = target;
  }

  /** 包んだ物を、小さく揺らす */
  #shake(): void {
    if (this.hasAttribute("no-shake")) return;
    this.#body.classList.remove("shake");
    void this.#body.offsetWidth;
    this.#body.classList.add("shake");
    this.#after(SHAKE_MS, () => this.#body.classList.remove("shake"));
  }

  /** 残す数を超えた分を、古い物から消す */
  #trim(): void {
    const max = Math.max(1, Math.floor(this.#number("max", MAX)));
    const live = Array.from(this.#sky.querySelectorAll(".star:not(.gone)"));
    for (const old of live.slice(0, Math.max(0, live.length - max))) this.#fade(old);
  }

  /** 手裏剣を、薄くしてから消す */
  #fade(star: Element): void {
    if (!star.isConnected || star.classList.contains("gone")) return;
    star.classList.add("gone");
    this.#after(FADE_MS, () => star.remove());
  }

  /** 刺さってから消えるまでの時間。0 は、消さない */
  #stay(): number {
    const raw = this.getAttribute("stay");
    if (raw === null || raw.trim() === "") return STAY_MS;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : STAY_MS;
  }

  #after(ms: number, run: () => void): void {
    const timer = setTimeout(() => {
      this.#timers.delete(timer);
      run();
    }, ms);
    this.#timers.add(timer);
  }

  /** 属性を、0 より大きい数として読む。読めなければ fallback */
  #number(name: string, fallback: number): number {
    const value = Number(this.getAttribute(name));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}
