import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 小判で祝う部品(仮の案)。
 *
 * 何かを達成した時に `fire()` を呼ぶと、小判が弾けて散り、続けて上の端からも降る。
 * 物を包んだ時は、その物を押した時にも、押した位置で祝う(ボタンを包めば、押すと祝う)。
 * 小判は、回りながら落ち、床で弱く跳ねて、消える。
 * 見た目だけの部品で、下の物の操作は邪魔しない。
 *
 * 置き方:
 * - 物を包むと、その箱の中に降る。
 * - 画面いっぱいに降らせる時は、`position: fixed; inset: 0; pointer-events: none` を、この部品に書く。
 *
 * 属性:
 * - `count`: 小判の数(既定 46)。6 割が弾けて、残りが降る
 * - `floor`: 小判が跳ねる床の高さ(下の端からの px。既定 0)
 * - `manual`: 包んだ物を押しても、祝わない(`fire()` を呼んだ時だけ祝う)
 *
 * メソッド:
 * - `fire(x?, y?)`: 祝う。(x, y) は、弾ける位置(この部品の左上から)。省くと、上寄りの真ん中
 * - `stop()`: すぐに止めて、消す
 *
 * プロパティ: `running`(降っている間は true)。
 * イベント: `done`(小判が全部消えた)。
 *
 * 外から変えられる所:
 * - `--koban-gold`(小判の色)、`--koban-edge`(縁と刻みの色)、`--koban-shine`(光りの色)
 * - `--iwai-layer`(小判を重ねる順。既定 1)
 *
 * 「動きを減らす」の時は、降らせない。弾ける位置に、小判を少しの間だけ見せて、消す。
 */

const COUNT = 46;
/** 弾ける小判の割合 */
const BURST_RATE = 28 / 46;
/** 下へ引く強さ(px / 秒²) */
const GRAVITY = 1100;
const SPARK_GRAVITY = 500;
/** 「動きを減らす」の時に、小判を見せておく時間 */
const STILL_MS = 1600;
const STILL_COINS = 5;

export interface Coin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 傾きと、その回る速さ */
  turn: number;
  spin: number;
  /** 裏返る動きの、始まりの位置 */
  phase: number;
  age: number;
  life: number;
  size: number;
}

/** 弾けた時に散る、金の粒 */
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

type Random = () => number;

function between(random: Random, min: number, max: number): number {
  return min + random() * (max - min);
}

/**
 * 小判を作る。先頭の 6 割ほどは (x, y) で弾けて左右へ散り、残りは上の端の外から降る。
 * width は、降らせる範囲の幅。
 */
export function makeCoins(
  width: number,
  x: number,
  y: number,
  count: number,
  random: Random,
): Coin[] {
  const burstCount = Math.round(count * BURST_RATE);
  const coins: Coin[] = [];
  for (let i = 0; i < count; i++) {
    const burst = i < burstCount;
    coins.push({
      x: burst ? x + between(random, -24, 24) : between(random, 0.06, 0.94) * width,
      y: burst ? y : between(random, -420, -30),
      vx: burst ? between(random, -0.55, 0.55) * width : between(random, -30, 30),
      vy: burst ? between(random, -460, 40) : between(random, 0, 160),
      turn: between(random, -0.5, 0.5),
      spin: between(random, -4, 4),
      phase: between(random, 0, 6.28),
      age: 0,
      life: between(random, 3.4, 4.8),
      size: between(random, 10, 14),
    });
  }
  return coins;
}

/** 小判を dt 秒だけ進める。floor(床の y)に当たると、弱く跳ね返る */
export function stepCoin(coin: Coin, dt: number, floor: number): void {
  coin.age += dt;
  coin.vy += GRAVITY * dt;
  coin.x += coin.vx * dt;
  coin.y += coin.vy * dt;
  coin.turn += coin.spin * dt;
  if (coin.y > floor) {
    coin.y = floor;
    coin.vy *= -0.45;
    coin.vx *= 0.7;
    coin.spin *= 0.5;
  }
}

interface Colors {
  gold: string;
  edge: string;
  shine: string;
}

/** 小判。縦に長い楕円に、横の刻みを入れる。flip は、裏返る途中の幅(0〜1) */
function drawKoban(c: CanvasRenderingContext2D, size: number, flip: number, colors: Colors): void {
  const w = Math.max(1.2, size * 0.62 * flip);
  c.fillStyle = colors.edge;
  c.beginPath();
  c.ellipse(0, 0, w + 1.6, size + 1.6, 0, 0, 7);
  c.fill();
  c.fillStyle = colors.gold;
  c.beginPath();
  c.ellipse(0, 0, w, size, 0, 0, 7);
  c.fill();
  if (flip < 0.45) return;
  c.strokeStyle = colors.edge;
  c.lineWidth = 1;
  c.lineCap = "round";
  for (const y of [-0.5, -0.25, 0.25, 0.5]) {
    const half = w * 0.55 * Math.sqrt(1 - y * y);
    c.beginPath();
    c.moveTo(-half, y * size);
    c.lineTo(half, y * size);
    c.stroke();
  }
  c.fillStyle = colors.shine;
  c.beginPath();
  c.ellipse(-w * 0.3, -size * 0.62, w * 0.22, size * 0.12, -0.5, 0, 7);
  c.fill();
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

export default class IwaiKoban extends HTMLElement {
  /** 0 以上 1 未満の数を返す。小判の散り方に使う。検査の時に差し替える */
  random: Random = Math.random;

  #canvas: HTMLCanvasElement;
  #coins: Coin[] = [];
  #sparks: Spark[] = [];
  #frame = 0;
  #last = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #width = 0;
  #height = 0;
  #ratio = 1;
  #colors: Colors = { gold: "#e0b860", edge: "#8a5a16", shine: "#fff3c4" };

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

  /** 降っている間は true */
  get running(): boolean {
    return this.#frame !== 0 || this.#timer !== undefined;
  }

  /** 祝う。(x, y) は弾ける位置。省くと、上寄りの真ん中 */
  fire(x?: number, y?: number): void {
    if (!this.isConnected) return;
    this.#measure();
    const atX = x ?? this.#width / 2;
    const atY = y ?? Math.min(84, this.#height * 0.2);
    const count = Math.max(1, Math.floor(this.#number("count", COUNT)));

    if (prefersReducedMotion()) {
      this.#showStill(atX, atY);
      return;
    }

    this.#coins.push(...makeCoins(this.#width, atX, atY, count, this.random));
    const sparks = Math.round((count * 16) / COUNT);
    for (let i = 0; i < sparks; i++) {
      const angle = between(this.random, 0, 6.28);
      const speed = between(this.random, 160, 420);
      this.#sparks.push({
        x: atX,
        y: atY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: between(this.random, 0.35, 0.6),
        size: between(this.random, 1.8, 3.4),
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
    this.#coins = [];
    this.#sparks = [];
    this.#context()?.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
  }

  #onClick = (event: MouseEvent): void => {
    if (this.hasAttribute("manual")) return;
    const box = this.getBoundingClientRect();
    const point = pressPoint(event);
    this.fire(point.x - box.left, point.y - box.top);
  };

  #tick = (time: number): void => {
    const dt = this.#last === 0 ? 0 : Math.min(0.05, (time - this.#last) / 1000);
    this.#last = time;
    const floor = this.#height - this.#number("floor", 0, true);
    for (const coin of this.#coins) stepCoin(coin, dt, floor);
    for (const spark of this.#sparks) {
      spark.age += dt;
      spark.vy += SPARK_GRAVITY * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }
    this.#coins = this.#coins.filter((coin) => coin.age <= coin.life);
    this.#sparks = this.#sparks.filter((spark) => spark.age <= spark.life);
    this.#draw();

    if (this.#coins.length === 0 && this.#sparks.length === 0) {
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
    for (const spark of this.#sparks) {
      c.globalAlpha = 1 - spark.age / spark.life;
      c.fillStyle = this.#colors.gold;
      c.beginPath();
      c.arc(spark.x, spark.y, spark.size, 0, 7);
      c.fill();
    }
    for (const coin of this.#coins) {
      const u = coin.age / coin.life;
      c.globalAlpha = u > 0.85 ? (1 - u) / 0.15 : 1;
      c.save();
      c.translate(coin.x, coin.y);
      c.rotate(coin.turn);
      drawKoban(c, coin.size, Math.abs(Math.cos(coin.age * 7 + coin.phase)), this.#colors);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  /** 「動きを減らす」の時。弾ける位置に、小判を並べて見せてから、消す */
  #showStill(x: number, y: number): void {
    const c = this.#context();
    if (c) {
      c.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
      c.clearRect(0, 0, this.#width, this.#height);
      for (let i = 0; i < STILL_COINS; i++) {
        const offset = i - (STILL_COINS - 1) / 2;
        c.save();
        c.translate(x + offset * 26, y + Math.abs(offset) * 8);
        c.rotate(offset * 0.22);
        drawKoban(c, 12, 1, this.#colors);
        c.restore();
      }
    }
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#context()?.clearRect(0, 0, this.#width, this.#height);
      this.dispatchEvent(new CustomEvent("done", { bubbles: true }));
    }, STILL_MS);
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
    const read = (name: string, fallback: string): string =>
      style.getPropertyValue(name).trim() || fallback;
    this.#colors = {
      gold: read("--koban-gold", "#e0b860"),
      edge: read("--koban-edge", "#8a5a16"),
      shine: read("--koban-shine", "#fff3c4"),
    };
  }

  #context(): CanvasRenderingContext2D | null {
    try {
      return this.#canvas.getContext("2d");
    } catch {
      return null;
    }
  }

  /** 属性を数として読む。読めなければ fallback。zero が true なら、0 も受ける */
  #number(name: string, fallback: number, zero = false): number {
    const raw = this.getAttribute(name);
    if (raw === null || raw.trim() === "") return fallback;
    const value = Number(raw);
    if (!Number.isFinite(value)) return fallback;
    return value > 0 || (zero && value === 0) ? value : fallback;
  }
}
