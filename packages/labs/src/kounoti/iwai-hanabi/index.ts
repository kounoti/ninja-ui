import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 花火で祝う部品(仮の案)。
 *
 * 何かを達成した時に `fire()` を呼ぶと、花火が下から上がり、空で丸く開く。
 * 何発かが、少しずつ遅れて上がる。粒は、散りながら少し落ちて、消える。
 * 物を包んだ時は、その物を押した時にも祝う(ボタンを包めば、押すと祝う)。
 * 見た目だけの部品で、下の物の操作は邪魔しない。
 *
 * 置き方:
 * - 物を包むと、その箱の中に上がる。暗い地の上で使うと、よく見える。
 * - 画面いっぱいに上げる時は、`position: fixed; inset: 0; pointer-events: none` を、この部品に書く。
 *
 * 属性:
 * - `count`: 上げる数(既定 9)
 * - `manual`: 包んだ物を押しても、祝わない(`fire()` を呼んだ時だけ祝う)
 *
 * メソッド:
 * - `fire()`: 祝う。箱の上半分の好きな所に、`count` 発を上げる
 * - `fire(x, y)`: (x, y) に、1 発だけ上げる(この部品の左上からの位置)
 * - `stop()`: すぐに止めて、消す
 *
 * プロパティ: `running`(上がっている間は true)。
 * イベント: `done`(花火が全部消えた)。
 *
 * 外から変えられる所:
 * - `--hanabi-1` 〜 `--hanabi-4`(花火の色。順に使う)
 * - `--iwai-layer`(花火を重ねる順。既定 1)
 *
 * 「動きを減らす」の時は、上げない。開いた形を、少しの間だけ見せて、消す。
 */

const COUNT = 9;
/** 1 発の粒の数 */
const SPARKS = 38;
/** 粒を下へ引く強さ(px / 秒²) */
const GRAVITY = 150;
/** 上がるのにかける秒 */
const RISE_SEC = 0.45;
/** 次の 1 発までの間 */
const GAP_SEC = 0.27;
/** 「動きを減らす」の時に、見せておく時間 */
const STILL_MS = 1600;
const DEFAULT_COLORS = ["#e0b860", "#c7483b", "#f7f2e9", "#eba9a2"];

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 負の間は、まだ開いていない */
  age: number;
  life: number;
  size: number;
  color: string;
}

export interface Shell {
  x: number;
  y: number;
  /** 開くまでの秒 */
  delay: number;
}

/** 上がっていく筋 */
interface Rocket {
  x: number;
  fromY: number;
  toY: number;
  /** 負の間は、まだ上がり始めていない。RISE_SEC で、開く所に着く */
  age: number;
  color: string;
}

type Random = () => number;

function between(random: Random, min: number, max: number): number {
  return min + random() * (max - min);
}

/** どこに、いつ開くかを決める。箱の上半分に、少しずつ遅らせて並べる */
export function planShells(width: number, height: number, count: number, random: Random): Shell[] {
  const shells: Shell[] = [];
  for (let i = 0; i < count; i++) {
    shells.push({
      x: between(random, 0.14, 0.86) * width,
      y: between(random, 0.14, 0.5) * height,
      delay: RISE_SEC + i * GAP_SEC + between(random, 0, 0.12),
    });
  }
  return shells;
}

/** 1 発ぶんの粒を作る。(x, y) から、丸く四方へ散る。delay 秒たつまでは、待っている */
export function makeShell(
  x: number,
  y: number,
  delay: number,
  color: string,
  random: Random,
): Spark[] {
  const speed = between(random, 190, 290);
  const sparks: Spark[] = [];
  for (let i = 0; i < SPARKS; i++) {
    const angle = (i / SPARKS) * 6.28 + between(random, 0, 0.1);
    const v = speed * between(random, 0.72, 1);
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      age: -delay,
      life: between(random, 0.9, 1.5),
      size: between(random, 1.8, 3.4),
      color,
    });
  }
  return sparks;
}

/** 粒を dt 秒だけ進める。開くまでは、動かさない */
export function stepSpark(spark: Spark, dt: number): void {
  spark.age += dt;
  if (spark.age < 0) return;
  spark.vy += GRAVITY * dt;
  spark.x += spark.vx * dt;
  spark.y += spark.vy * dt;
}

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host { position: relative; display: block; }
  :host([hidden]) { display: none; }
  canvas {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    pointer-events: none;
    z-index: var(--iwai-layer, 1);
  }
</style>
<slot></slot>
<canvas aria-hidden="true"></canvas>
`;

export default class IwaiHanabi extends HTMLElement {
  /** 0 以上 1 未満の数を返す。開く位置と散り方に使う。検査の時に差し替える */
  random: Random = Math.random;

  #canvas: HTMLCanvasElement;
  #sparks: Spark[] = [];
  #rockets: Rocket[] = [];
  #frame = 0;
  #last = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #width = 0;
  #height = 0;
  #ratio = 1;
  #colors: string[] = DEFAULT_COLORS;
  /** 次に使う色の番号 */
  #next = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#canvas = root.querySelector("canvas") as HTMLCanvasElement;
  }

  connectedCallback(): void {
    this.addEventListener("click", this.#onClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.#onClick);
    this.stop();
  }

  /** 上がっている間は true */
  get running(): boolean {
    return this.#frame !== 0 || this.#timer !== undefined;
  }

  /** 祝う。位置を渡すと、そこに 1 発だけ上げる。省くと、箱の上半分に count 発を上げる */
  fire(x?: number, y?: number): void {
    if (!this.isConnected) return;
    this.#measure();
    const shells: Shell[] =
      x !== undefined && y !== undefined
        ? [{ x, y, delay: RISE_SEC }]
        : planShells(this.#width, this.#height, this.#count(), this.random);

    if (prefersReducedMotion()) {
      this.#showStill(shells.slice(0, 3));
      return;
    }

    for (const shell of shells) {
      const color = this.#color();
      this.#sparks.push(...makeShell(shell.x, shell.y, shell.delay, color, this.random));
      this.#rockets.push({
        x: shell.x,
        fromY: this.#height,
        toY: shell.y,
        age: RISE_SEC - shell.delay,
        color,
      });
    }
    if (this.#frame === 0) {
      this.#last = 0;
      this.#frame = requestAnimationFrame(this.#tick);
    }
  }

  /** すぐに止めて、消す。done は出さない */
  stop(): void {
    if (this.#frame !== 0) cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#sparks = [];
    this.#rockets = [];
    this.#context()?.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
  }

  #onClick = (): void => {
    if (this.hasAttribute("manual")) return;
    this.fire();
  };

  #tick = (time: number): void => {
    const dt = this.#last === 0 ? 0 : Math.min(0.05, (time - this.#last) / 1000);
    this.#last = time;
    for (const spark of this.#sparks) stepSpark(spark, dt);
    for (const rocket of this.#rockets) rocket.age += dt;
    this.#sparks = this.#sparks.filter((spark) => spark.age <= spark.life);
    this.#rockets = this.#rockets.filter((rocket) => rocket.age < RISE_SEC);
    this.#draw();

    if (this.#sparks.length === 0 && this.#rockets.length === 0) {
      this.#frame = 0;
      this.dispatchEvent(new CustomEvent("done", { bubbles: true }));
      return;
    }
    this.#frame = requestAnimationFrame(this.#tick);
  };

  #draw(): void {
    const c = this.#context();
    if (!c) return;
    c.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
    c.clearRect(0, 0, this.#width, this.#height);
    c.lineCap = "round";
    for (const rocket of this.#rockets) {
      if (rocket.age < 0) continue;
      // 上がるほど遅くなる
      const q = rocket.age / RISE_SEC;
      const eased = 1 - (1 - q) * (1 - q);
      const y = rocket.fromY + (rocket.toY - rocket.fromY) * eased;
      const tail = Math.min(rocket.fromY, y + 26 * (1 - q) + 6);
      c.globalAlpha = 0.9;
      c.strokeStyle = rocket.color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(rocket.x, tail);
      c.lineTo(rocket.x, y);
      c.stroke();
    }
    for (const spark of this.#sparks) {
      if (spark.age < 0) continue;
      c.globalAlpha = 1 - spark.age / spark.life;
      c.fillStyle = spark.color;
      c.beginPath();
      c.arc(spark.x, spark.y, spark.size, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  /** 「動きを減らす」の時。開いた形を、動かさずに見せてから、消す */
  #showStill(shells: Shell[]): void {
    const c = this.#context();
    if (c) {
      c.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
      c.clearRect(0, 0, this.#width, this.#height);
      for (const shell of shells) {
        c.fillStyle = this.#color();
        for (let ring = 1; ring <= 2; ring++) {
          for (let i = 0; i < 14; i++) {
            const angle = (i / 14) * 6.28 + ring * 0.2;
            c.beginPath();
            c.arc(
              shell.x + Math.cos(angle) * ring * 24,
              shell.y + Math.sin(angle) * ring * 24,
              ring === 1 ? 2.6 : 2,
              0,
              7,
            );
            c.fill();
          }
        }
      }
    }
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#context()?.clearRect(0, 0, this.#width, this.#height);
      this.dispatchEvent(new CustomEvent("done", { bubbles: true }));
    }, STILL_MS);
  }

  /** 色を、順に 1 つ返す */
  #color(): string {
    const color = this.#colors[this.#next % this.#colors.length] ?? DEFAULT_COLORS[0];
    this.#next += 1;
    return color as string;
  }

  #count(): number {
    const value = Number(this.getAttribute("count"));
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : COUNT;
  }

  /** 箱の大きさと色を読み、絵の大きさを合わせる */
  #measure(): void {
    const box = this.getBoundingClientRect();
    this.#width = box.width;
    this.#height = box.height;
    this.#ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.round(this.#width * this.#ratio);
    const h = Math.round(this.#height * this.#ratio);
    if (this.#canvas.width !== w) this.#canvas.width = w;
    if (this.#canvas.height !== h) this.#canvas.height = h;

    const style = getComputedStyle(this);
    this.#colors = DEFAULT_COLORS.map(
      (fallback, i) => style.getPropertyValue(`--hanabi-${i + 1}`).trim() || fallback,
    );
  }

  #context(): CanvasRenderingContext2D | null {
    try {
      return this.#canvas.getContext("2d");
    } catch {
      return null;
    }
  }
}
