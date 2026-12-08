import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 煙玉の煙。toast-kemuri と tabs-kawarimi が共有する。
 *
 * 使う側は、影の中に `<div class="smoke" aria-hidden="true"></div>` を置き、
 * 覆いたい物と同じ大きさに重ねる。
 *
 * 見た目は 2 つ。
 * - moku(既定): 玉が足元に落ちて割れ、その 1 点から煙が吹き出して覆い、立ちのぼりながら薄れる。canvas に描く
 * - pon: 漫画風。墨の縁の白い丸が、はじけて消える
 */

export const KEMURI_CSS = `
  .smoke {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .smoke canvas {
    position: absolute;
    display: none;
  }
  .smoke canvas.on { display: block; }
  .puff {
    position: absolute;
    box-sizing: border-box;
    border: 2px solid var(--ink, #17161c);
    border-radius: 50%;
    background: #f6f3ec;
    opacity: 0;
  }
`;

/** 煙の長さ(ミリ秒)。peak は中身を覆い切る時機で、この時に中身を消す・入れ替える。clear は晴れる時機 */
export interface Kemuri {
  peak: number;
  clear: number;
}

/**
 * 煙玉を 1 つ使う。「動きを減らす」設定の時は何もせず、null を返す。
 * `pace` を小さくすると、早く終わる(よく触る部品に使う)。
 */
export function kemuri(layer: HTMLElement, host: Element, pace = 1): Kemuri | null {
  if (prefersReducedMotion()) return null;
  return host.getAttribute("variant") === "pon" ? pon(layer) : moku(layer, pace);
}

// ---- moku: canvas に煙の粒を描く ----

/** 覆う物の外へ、煙がはみ出す幅 */
const PAD = 80;
/** 上へ立ちのぼる高さ */
const RISE = 130;

/** いつも同じ形になる乱数 */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const SPRITE = 128;
let sprites: HTMLCanvasElement[] | null = null;

/** 不ぞろいな形の煙の粒。明るさと形を変えて、何枚か用意しておく */
function getSprites(): HTMLCanvasElement[] {
  if (sprites) return sprites;
  const tones = [238, 214, 188, 160, 132];
  sprites = tones.map((tone, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = SPRITE;
    canvas.height = SPRITE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    const random = seeded(index * 97 + 13);
    for (let i = 0; i < 11; i++) {
      const angle = random() * Math.PI * 2;
      const away = random() * 24;
      const x = SPRITE / 2 + Math.cos(angle) * away;
      const y = SPRITE / 2 + Math.sin(angle) * away;
      const radius = 22 + random() * 16;
      // 上の方を少し明るく、下の方を少し暗くして、かたまりの厚みを出す
      const shade = Math.round(tone + (SPRITE / 2 - y) * 0.7);
      const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
      fill.addColorStop(0, `rgb(${shade} ${shade} ${shade + 6} / 88%)`);
      fill.addColorStop(0.55, `rgb(${shade} ${shade} ${shade + 6} / 52%)`);
      fill.addColorStop(1, `rgb(${shade} ${shade} ${shade + 6} / 0%)`);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  });
  return sprites;
}

interface Grain {
  x: number;
  y: number;
  /** 弾けた勢いで進む距離 */
  burstX: number;
  burstY: number;
  /** 立ちのぼる速さ(px/秒) */
  rise: number;
  /** 横にゆれる幅と速さ */
  sway: number;
  swaySpeed: number;
  from: number;
  to: number;
  born: number;
  life: number;
  turn: number;
  spin: number;
  sprite: HTMLCanvasElement;
}

const running = new WeakMap<HTMLElement, number>();

/** 玉が落ちてくる長さと、割れてから煙が中身を覆い切るまでの長さ */
const DROP_MS = 280;
const COVER_MS = 280;
const BALL = 9;

/** 煙玉。黒い玉に、紙の帯と、火の付いた導火線 */
function drawBall(ctx: CanvasRenderingContext2D, flicker: number): void {
  ctx.fillStyle = "#2b2927";
  ctx.beginPath();
  ctx.arc(0, 0, BALL, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8dcc0";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-BALL + 0.6, 0);
  ctx.lineTo(BALL - 0.6, 0);
  ctx.stroke();
  ctx.strokeStyle = "#7a6642";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -BALL);
  ctx.quadraticCurveTo(4, -BALL - 3, 3, -BALL - 7);
  ctx.stroke();
  ctx.fillStyle = `rgb(255 ${150 + flicker * 70} 60)`;
  ctx.beginPath();
  ctx.arc(3, -BALL - 7, 1.6 + flicker, 0, Math.PI * 2);
  ctx.fill();
}

function moku(layer: HTMLElement, pace: number): Kemuri | null {
  const canvas =
    layer.querySelector("canvas") ?? layer.appendChild(document.createElement("canvas"));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  cancelAnimationFrame(running.get(layer) ?? 0);

  const box = layer.getBoundingClientRect();
  // 画面の外へはみ出すと横スクロールが出るので、左右は画面の内側までにする
  const screen = document.documentElement.clientWidth;
  const padLeft = Math.max(0, Math.min(PAD, box.left));
  const padRight = Math.max(0, Math.min(PAD, screen - box.right));
  const width = box.width + padLeft + padRight;
  const height = box.height + PAD + RISE;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.inlineSize = `${width}px`;
  canvas.style.blockSize = `${height}px`;
  canvas.style.left = `${-padLeft}px`;
  canvas.style.top = `${-RISE}px`;
  canvas.classList.add("on");

  const pictures = getSprites();
  const drop = DROP_MS * pace;
  // 玉が落ちる所。覆う物の足元の真ん中
  const hitX = padLeft + box.width / 2;
  const hitY = RISE + box.height - BALL;
  // 斜め上から投げ込まれる
  const fromX = Math.min(width - BALL * 2, hitX + 64);
  const fromY = Math.max(BALL * 2, RISE - 76);
  const base = Math.max(22, Math.min(box.height * 0.62, 48));
  const count = Math.max(44, Math.min(Math.round(box.width / 3.6), 96));
  const random = Math.random;

  const grains: Grain[] = [];
  let clear = 0;
  for (let i = 0; i < count; i++) {
    // 割れた 1 点から、続けて吹き出す。後から出た粒ほど高く上がり、長く残る
    const order = i / count;
    const born = drop + order ** 1.4 * 340 * pace;
    const life = (680 + random() * 520 + order * 260) * pace;
    const side = random() - 0.5;
    grains.push({
      x: hitX + side * 8,
      y: hitY - random() * 4,
      burstX: side * box.width * 1.25 + (random() - 0.5) * 24,
      burstY: -(random() ** 0.8 * box.height * 0.95),
      rise: 12 + random() * 28 + order * 26,
      sway: 4 + random() * 10,
      swaySpeed: 2 + random() * 3,
      from: base * (0.1 + random() * 0.1),
      to: base * (1.05 + random() * 0.95),
      born,
      life,
      turn: random() * Math.PI * 2,
      spin: (random() - 0.5) * 1.2,
      sprite: pictures[i % pictures.length] as HTMLCanvasElement,
    });
    clear = Math.max(clear, born + life);
  }
  // 暗い粒を先に描いて、明るい粒を手前に重ねる
  grains.sort((a, b) => pictures.indexOf(b.sprite) - pictures.indexOf(a.sprite));

  const start = performance.now();
  const frame = (): void => {
    const now = performance.now() - start;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (now >= clear) {
      canvas.classList.remove("on");
      running.delete(layer);
      return;
    }

    if (now < drop) {
      // 玉が、回りながら落ちてくる。落ちるほど速くなる
      const part = now / drop;
      const x = fromX + (hitX - fromX) * part;
      const y = fromY + (hitY - fromY) * part * part;
      ctx.setTransform(ratio, 0, 0, ratio, x * ratio, y * ratio);
      ctx.rotate(-part * 5);
      drawBall(ctx, Math.sin(now / 18) * 0.5 + 0.5);
    } else {
      const since = (now - drop) / pace;
      // 当たった所に、土ぼこりの輪が広がる(光らせない)
      if (since < 260) {
        ctx.strokeStyle = `rgb(122 112 98 / ${(1 - since / 260) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(hitX, hitY + BALL, 8 + since * 0.3, 2.5 + since * 0.025, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 玉は 2 つに割れて、殻が左右へ跳ねて転がる
      if (since < 520) {
        const hop = Math.sin(Math.PI * Math.min(1, since / 300)) * 12;
        for (const dir of [-1, 1]) {
          const x = hitX + dir * (4 + since * 0.085);
          ctx.setTransform(ratio, 0, 0, ratio, x * ratio, (hitY - hop) * ratio);
          ctx.rotate(dir * (0.4 + since * 0.012));
          ctx.globalAlpha = Math.min(1, (520 - since) / 180);
          ctx.fillStyle = "#2b2927";
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            BALL,
            dir > 0 ? -Math.PI / 2 : Math.PI / 2,
            dir > 0 ? Math.PI / 2 : -Math.PI / 2,
          );
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    for (const grain of grains) {
      const age = now - grain.born;
      if (age <= 0 || age >= grain.life) continue;
      const part = age / grain.life;
      const seconds = age / 1000;
      // 吹き出した勢いはすぐに落ち、そのあとは、ゆっくり立ちのぼる
      const burst = 1 - Math.exp((-7 * seconds) / pace);
      const x =
        grain.x +
        grain.burstX * burst +
        Math.sin(seconds * grain.swaySpeed + grain.turn) * grain.sway * part;
      const y = grain.y + grain.burstY * burst - grain.rise * seconds;
      const radius =
        grain.from + (grain.to - grain.from) * (1 - Math.exp(-6 * part)) + part * base * 0.5;
      ctx.globalAlpha = Math.min(1, part / 0.06) * (1 - part) ** 1.25;
      ctx.setTransform(ratio, 0, 0, ratio, x * ratio, y * ratio);
      ctx.rotate(grain.turn + grain.spin * seconds);
      const size = radius * 2.3;
      ctx.drawImage(grain.sprite, -size / 2, -size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    running.set(layer, requestAnimationFrame(frame));
  };
  running.set(layer, requestAnimationFrame(frame));
  return { peak: drop + COVER_MS * pace, clear };
}

// ---- pon: 漫画風の丸 ----

/** 丸の置き場(%)、流れる先(px)、大きさの倍率 */
const SPOTS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [12, 55, -24, -6, 1],
  [32, 35, -10, -18, 1.25],
  [50, 60, 0, -12, 1.4],
  [68, 35, 10, -18, 1.25],
  [88, 55, 24, -6, 1],
  [40, 80, -6, 6, 0.9],
  [60, 80, 6, 6, 0.9],
];
const PON_MS = 520;
const PON_PEAK = 170;
const PON_STEP = 16;

function pon(layer: HTMLElement): Kemuri | null {
  if (typeof layer.animate !== "function") return null;
  let puffs = Array.from(layer.querySelectorAll<HTMLElement>(".puff"));
  if (puffs.length === 0) {
    puffs = SPOTS.map(() => {
      const puff = document.createElement("span");
      puff.className = "puff";
      layer.append(puff);
      return puff;
    });
  }
  const box = layer.getBoundingClientRect();
  const size = Math.max(36, Math.min(box.width * 0.3, box.height * 1.4, 110));
  const peak = PON_PEAK / PON_MS;
  SPOTS.forEach(([x, y, dx, dy, scale], i) => {
    const puff = puffs[i] as HTMLElement;
    for (const before of puff.getAnimations()) before.cancel();
    puff.style.inlineSize = `${size}px`;
    puff.style.blockSize = `${size}px`;
    puff.style.insetInlineStart = `calc(${x}% - ${size / 2}px)`;
    puff.style.insetBlockStart = `calc(${y}% - ${size / 2}px)`;
    puff.animate(
      [
        { scale: String(scale * 0.2), translate: "0 0", opacity: 0 },
        { scale: String(scale), translate: "0 0", opacity: 1, offset: peak },
        { scale: String(scale * 1.5), translate: `${dx}px ${dy}px`, opacity: 0 },
      ],
      { duration: PON_MS, delay: i * PON_STEP, easing: "ease-out" },
    );
  });
  return { peak: PON_PEAK, clear: PON_MS + SPOTS.length * PON_STEP };
}
