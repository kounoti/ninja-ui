/**
 * 舞台の上に重ねる絵(canvas)。
 *
 * 部品が担わない仕掛けを描く。部屋ごとに漂う物(木の葉、墨の雫、蛍、雨、金の埃)、
 * 投げた手裏剣、放った矢、墨のしぶきと染み、煙、丸太、桜吹雪と小判、秘伝の墨龍、
 * 夜空と花火、部屋を替える時の墨の刷毛。
 * 描く物が無くなったら、描き直しを止める。
 */

const INK = "#201408";
const SOOT = "#17100a";
const PAPER = "#f3ead8";
const LIGHT = "#f7f2e9";
const SHU = "#c7483b";
const GOLD = "#e0b860";
const DEEP_SHU = "#7a1c1a";

/** 手裏剣が飛んで刺さるまでの秒 */
const THROW_SEC = 0.24;
/** 墨の刷毛が横切る秒 */
const BRUSH_SEC = 0.95;
/** 矢が飛んで届くまでの秒 */
const ARROW_SEC = 0.42;
/** 墨龍が現れてから、戻って消えるまでの秒 */
const DRAGON_SEC = 6.5;
/** 墨龍の体の節の数と、節の間隔(道のりの角度) */
const DRAGON_SEGS = 54;
const DRAGON_GAP = 0.05;
/** 墨龍が泳ぐ道のりの長さ(角度)。8 の字を 2 周する */
const DRAGON_PATH = Math.PI * 4;
/** 夜空が出ている秒 */
const NIGHT_SEC = 3.6;
const NIGHT = "#0c0a12";
const STUCK_MAX = 12;
const STAIN_MAX = 26;

/** 部屋に漂う物。leaves = 木の葉 / drips = 墨の雫 / fireflies = 蛍 / rain = 雨 / dust = 金の埃 */
export type Ambient = "none" | "leaves" | "drips" | "fireflies" | "rain" | "dust";

const MOTE_COUNT: Record<Ambient, number> = {
  none: 0,
  leaves: 14,
  drips: 5,
  fireflies: 12,
  rain: 28,
  dust: 22,
};
const FLOOR = 62;

interface Dot {
  kind: "dot";
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  age: number;
  life: number;
  size: number;
  color: string;
}
interface Puff {
  kind: "puff";
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}
interface Petal {
  kind: "petal";
  x: number;
  y: number;
  vy: number;
  sway: number;
  phase: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
  size: number;
}
interface Coin {
  kind: "coin";
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  age: number;
  life: number;
  size: number;
}
interface Log {
  kind: "log";
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
}
interface Word {
  kind: "word";
  x: number;
  y: number;
  age: number;
  life: number;
  text: string;
}
type Particle = Dot | Puff | Petal | Coin | Log | Word;

/** 漂う物の 1 つ。x は幅に対する割合、y は上からの px、fall は 1 秒に落ちる px(負なら上る) */
interface Mote {
  x: number;
  y: number;
  size: number;
  fall: number;
  sway: number;
  phase: number;
  turn: number;
  spin: number;
  color: string;
  alpha: number;
}
interface Stain {
  x: number;
  y: number;
  blobs: [dx: number, dy: number, radius: number][];
}
interface Flying {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  onLand?: () => void;
}
interface Arrow {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  onLand?: () => void;
}
interface Dragon {
  t: number;
  onDone?: () => void;
}
interface Stuck {
  x: number;
  y: number;
  turn: number;
}
interface Band {
  offset: number;
  width: number;
  dry: boolean;
  alpha: number;
}
interface Brush {
  t: number;
  bands: Band[];
  swapped: boolean;
  onCovered: () => void;
  onDone: () => void;
}

export interface Fx {
  /** 墨のしぶき。power を上げると、多く、遠くへ散る */
  ink(x: number, y: number, power?: number): void;
  /** 壁に残る墨の染み */
  stain(x: number, y: number): void;
  /** 染みを拭き取る。墨龍と夜空も片付ける */
  wipe(): void;
  /** 忍者が消える時の煙 */
  smoke(x: number, y: number): void;
  /** 変わり身の丸太 */
  log(x: number, y: number): void;
  /** 浮かんで消える字 */
  word(x: number, y: number, text: string): void;
  /** 桜吹雪と小判 */
  party(): void;
  /** 矢を放つ。山なりに飛び、届いた時に onLand を呼ぶ */
  arrow(fromX: number, fromY: number, toX: number, toY: number, onLand?: () => void): void;
  /** 秘伝の墨龍。画面の真ん中から現れ、8 の字に泳いで戻る。泳いでいる間に呼ぶと、何もせず false を返す */
  dragon(onDone?: () => void): boolean;
  /** 夜空に花火を上げる */
  fireworks(): void;
  /** 手裏剣を投げる。刺さった時に onLand を呼ぶ */
  throwStar(x: number, y: number, onLand?: () => void): void;
  /** 墨の刷毛。画面が隠れた時に onCovered、通り過ぎたら onDone を呼ぶ */
  brush(onCovered: () => void, onDone: () => void): void;
  /** 部屋に漂う物を替える */
  ambient(kind: Ambient): void;
  /** 地の色が変わった時などに、描き直す */
  redraw(): void;
}

function random(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function createFx(canvas: HTMLCanvasElement, stage: HTMLElement): Fx {
  const context = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const still = (): boolean => motion.matches;
  const dark = (): boolean => stage.classList.contains("dark");

  let ratio = 1;
  let width = 0;
  let height = 0;
  let last = 0;
  let running = false;
  let clock = 0;

  let particles: Particle[] = [];
  let motes: Mote[] = [];
  let ambient: Ambient = "none";
  const stains: Stain[] = [];
  const arrows: Arrow[] = [];
  let dragon: Dragon | null = null;
  /** 夜空が出てからの秒。出ていない時は -1 */
  let night = -1;
  const flying: Flying[] = [];
  const stuck: Stuck[] = [];
  let brush: Brush | null = null;

  function resize(): void {
    ratio = Math.min(2, window.devicePixelRatio || 1);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    kick();
  }

  /** 漂う物を 1 つ作る。anywhere なら画面のどこかに、そうでなければ端の外に置く */
  function newMote(kind: Ambient, anywhere: boolean): Mote {
    const base = {
      x: random(-0.1, 1.1),
      y: anywhere ? random(0, height) : -20,
      phase: random(0, 6.28),
      turn: random(0, 6.28),
    };
    switch (kind) {
      case "drips":
        return {
          ...base,
          x: random(0.04, 0.96),
          // 落ちる間を空けるために、画面の上の遠くから始める
          y: -random(40, height * 2.2),
          size: random(3, 5.5),
          fall: random(300, 460),
          sway: 0,
          spin: 0,
          color: "",
          alpha: 0.85,
        };
      case "fireflies":
        return {
          ...base,
          y: anywhere ? random(0, height) : height + 20,
          size: random(1.6, 2.8),
          fall: -random(6, 18),
          sway: random(0.4, 1.1),
          spin: random(0.9, 2.2),
          color: GOLD,
          alpha: random(0.5, 0.95),
        };
      case "rain":
        return {
          ...base,
          x: random(-0.1, 1.3),
          size: random(12, 26),
          fall: random(520, 820),
          sway: 0,
          spin: 0,
          color: "",
          alpha: random(0.14, 0.3),
        };
      case "dust":
        return {
          ...base,
          size: random(0.9, 2.2),
          fall: random(5, 14),
          sway: random(0.3, 0.9),
          spin: random(0.5, 1.4),
          color: GOLD,
          alpha: random(0.25, 0.6),
        };
      default:
        return {
          ...base,
          size: random(5, 12),
          fall: random(22, 52),
          sway: random(0.6, 2),
          spin: random(-1.2, 1.2),
          color: Math.random() < 0.3 ? SHU : INK,
          alpha: random(0.3, 0.65),
        };
    }
  }

  function burst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    gravity: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = random(0, 6.28);
      const v = random(speed * 0.3, speed);
      particles.push({
        kind: "dot",
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.3,
        gravity,
        age: 0,
        life: random(0.35, 0.8),
        size: random(1.5, 4.5),
        color,
      });
    }
  }

  function active(): boolean {
    const drifting = ambient !== "none" && !still();
    const showing = arrows.length > 0 || dragon !== null || night >= 0;
    return particles.length > 0 || flying.length > 0 || brush !== null || drifting || showing;
  }

  function kick(): void {
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  /** 漂う物を 1 つ進めて描く。画面の外へ出たら false を返す */
  function drawMote(c: CanvasRenderingContext2D, m: Mote, dt: number, fg: string): boolean {
    m.y += m.fall * dt;
    const floor = height - FLOOR;
    switch (ambient) {
      case "drips": {
        const x = m.x * width;
        if (m.y >= floor) {
          burst(x, floor, 5, fg, 90, 520);
          return false;
        }
        if (m.y < -10) return true;
        c.globalAlpha = m.alpha;
        c.fillStyle = fg;
        c.beginPath();
        c.moveTo(x, m.y - m.size * 3.2);
        c.quadraticCurveTo(x + m.size * 1.1, m.y - m.size * 0.2, x, m.y + m.size);
        c.quadraticCurveTo(x - m.size * 1.1, m.y - m.size * 0.2, x, m.y - m.size * 3.2);
        c.fill();
        return true;
      }
      case "fireflies": {
        if (m.y < -20) return false;
        const x = m.x * width + Math.sin(clock * m.sway + m.phase) * 46;
        const y = m.y + Math.cos(clock * m.sway * 1.3 + m.phase) * 14;
        const glow = 0.25 + 0.75 * Math.abs(Math.sin(clock * m.spin + m.phase));
        c.fillStyle = m.color;
        c.globalAlpha = m.alpha * glow * 0.16;
        c.beginPath();
        c.arc(x, y, m.size * 4.5, 0, 7);
        c.fill();
        c.globalAlpha = m.alpha * glow;
        c.beginPath();
        c.arc(x, y, m.size, 0, 7);
        c.fill();
        return true;
      }
      case "rain": {
        if (m.y > height + 30) return false;
        const x = m.x * width - m.y * 0.22;
        c.globalAlpha = m.alpha;
        c.strokeStyle = fg;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x, m.y);
        c.lineTo(x - m.size * 0.22, m.y + m.size);
        c.stroke();
        return true;
      }
      case "dust": {
        if (m.y > height + 20) return false;
        const x = m.x * width + Math.sin(clock * m.sway + m.phase) * 34;
        c.globalAlpha = m.alpha * (0.45 + 0.55 * Math.abs(Math.sin(clock * m.spin + m.phase)));
        c.fillStyle = m.color;
        c.beginPath();
        c.arc(x, m.y, m.size, 0, 7);
        c.fill();
        return true;
      }
      default: {
        if (m.y > height + 20) return false;
        m.turn += m.spin * dt;
        c.save();
        c.translate(m.x * width + Math.sin(clock * m.sway + m.phase) * 26, m.y);
        c.rotate(m.turn);
        c.globalAlpha = m.alpha;
        c.fillStyle = m.color;
        c.beginPath();
        c.moveTo(-m.size, 0);
        c.quadraticCurveTo(0, -m.size * 0.7, m.size, 0);
        c.quadraticCurveTo(0, m.size * 0.7, -m.size, 0);
        c.fill();
        c.restore();
        return true;
      }
    }
  }

  /** 矢の、道のりの q(0〜1)での位置。山なりに飛ぶ */
  function arrowAt(arrow: Arrow, q: number): [x: number, y: number] {
    const far = Math.hypot(arrow.toX - arrow.fromX, arrow.toY - arrow.fromY);
    const lift = Math.sin(Math.PI * q) * (50 + far * 0.18);
    return [
      arrow.fromX + (arrow.toX - arrow.fromX) * q,
      arrow.fromY + (arrow.toY - arrow.fromY) * q - lift,
    ];
  }

  function drawArrow(c: CanvasRenderingContext2D, arrow: Arrow, q: number, fg: string): void {
    const [x, y] = arrowAt(arrow, q);
    const [nx, ny] = arrowAt(arrow, q + 0.02);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(ny - y, nx - x));
    c.strokeStyle = fg;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-40, 0);
    c.lineTo(0, 0);
    c.stroke();
    c.fillStyle = fg;
    c.beginPath();
    c.moveTo(6, 0);
    c.lineTo(-5, -5);
    c.lineTo(-5, 5);
    c.closePath();
    c.fill();
    c.fillStyle = SHU;
    c.beginPath();
    c.moveTo(-40, 0);
    c.lineTo(-48, -6);
    c.lineTo(-34, 0);
    c.lineTo(-48, 6);
    c.closePath();
    c.fill();
    c.restore();
  }

  /** 墨龍の、道のりの角度 a での位置。8 の字を描く */
  function dragonAt(a: number): [x: number, y: number] {
    return [width / 2 + width * 0.42 * Math.sin(a), height * 0.46 + height * 0.3 * Math.sin(2 * a)];
  }

  function drawDragon(c: CanvasRenderingContext2D, d: Dragon, fg: string): void {
    const size = Math.max(0.6, Math.min(1.4, Math.min(width, height) / 800));
    const head = (d.t / DRAGON_SEC) * (DRAGON_PATH + DRAGON_SEGS * DRAGON_GAP);
    const inside = (a: number): boolean => a >= 0 && a <= DRAGON_PATH;

    // 尾から頭へ描く。体は、進む向きと直角に少しうねる
    for (let i = DRAGON_SEGS - 1; i >= 1; i--) {
      const a = head - i * DRAGON_GAP;
      if (!inside(a)) continue;
      const [x, y] = dragonAt(a);
      const [nx, ny] = dragonAt(a + 0.01);
      const turn = Math.atan2(ny - y, nx - x) + Math.PI / 2;
      const wave = Math.sin(a * 9 - clock * 7) * 7 * size;
      const px = x + Math.cos(turn) * wave;
      const py = y + Math.sin(turn) * wave;
      const radius = size * (5 + 21 * (1 - i / DRAGON_SEGS) ** 0.8);
      c.globalAlpha = 0.94;
      c.fillStyle = fg;
      c.beginPath();
      c.arc(px, py, radius, 0, 7);
      c.fill();
      if (i % 4 === 0) {
        // 背びれ
        c.beginPath();
        c.moveTo(px + Math.cos(turn) * radius * 0.7, py + Math.sin(turn) * radius * 0.7);
        c.lineTo(px + Math.cos(turn) * radius * 1.7, py + Math.sin(turn) * radius * 1.7);
        c.lineTo(px + Math.cos(turn + 1) * radius, py + Math.sin(turn + 1) * radius);
        c.closePath();
        c.fill();
        c.fillStyle = GOLD;
        c.globalAlpha = 0.8;
        c.beginPath();
        c.arc(px, py, radius * 0.22, 0, 7);
        c.fill();
      }
      if (Math.random() < 0.012) burst(px, py, 2, fg, 70, 260);
    }

    if (inside(head)) {
      const [x, y] = dragonAt(head);
      const [nx, ny] = dragonAt(head + 0.01);
      const r = 30 * size;
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(ny - y, nx - x));
      c.globalAlpha = 1;
      c.fillStyle = fg;
      c.strokeStyle = fg;
      c.lineCap = "round";
      // 頭と、前に伸びた口先
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(r * 0.9, 0, r * 0.85, r * 0.55, 0, 0, 7);
      c.fill();
      // 角
      c.lineWidth = 5 * size;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(-r * 0.2, side * r * 0.7);
        c.quadraticCurveTo(-r * 1.1, side * r * 1.1, -r * 1.7, side * r * 1.6);
        c.stroke();
      }
      // ひげ。泳ぎに合わせて揺れる
      c.lineWidth = 2.5 * size;
      for (const side of [-1, 1]) {
        const sway = Math.sin(clock * 5 + side) * r * 0.4;
        c.beginPath();
        c.moveTo(r * 1.5, side * r * 0.3);
        c.quadraticCurveTo(r * 2.4, side * r * 1.3 + sway, r * 1.2, side * r * 2 + sway);
        c.stroke();
      }
      // 目
      for (const side of [-1, 1]) {
        c.fillStyle = GOLD;
        c.beginPath();
        c.arc(r * 0.45, side * r * 0.42, r * 0.2, 0, 7);
        c.fill();
        c.fillStyle = SOOT;
        c.beginPath();
        c.arc(r * 0.5, side * r * 0.42, r * 0.09, 0, 7);
        c.fill();
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }

  function drawStar(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    turn: number,
    color: string,
  ): void {
    const radius = 13;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const r = i % 2 ? radius * 0.3 : radius;
      c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    c.closePath();
    c.fill();
    c.fillStyle = dark() ? INK : PAPER;
    c.beginPath();
    c.arc(0, 0, radius * 0.16, 0, 7);
    c.fill();
    c.restore();
  }

  /** 変わり身の丸太。樹皮の筋、節、切り株、年輪のある切り口を描く。原点は丸太の真ん中 */
  function drawLog(c: CanvasRenderingContext2D, log: Log, alpha: number): void {
    c.save();
    c.translate(log.x, log.y);
    c.rotate(log.turn);
    c.globalAlpha = alpha;
    c.lineJoin = "round";
    c.lineCap = "round";

    // 枝の切り株
    c.fillStyle = "#7a4d24";
    c.strokeStyle = SOOT;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-8, -10);
    c.lineTo(-6.5, -16);
    c.lineTo(0.5, -16);
    c.lineTo(2, -10);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#e8cfa2";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(-3, -15.6, 3.2, 1.3, 0, 0, 7);
    c.fill();
    c.stroke();

    // 幹。上を明るく、下を暗くして、丸みを出す
    const bark = c.createLinearGradient(0, -11, 0, 11);
    bark.addColorStop(0, "#a9703a");
    bark.addColorStop(0.45, "#8a5a2b");
    bark.addColorStop(1, "#57371a");
    c.fillStyle = bark;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-25, -11, 50, 22, 7);
    c.fill();
    c.stroke();

    c.globalAlpha = alpha * 0.7;
    c.strokeStyle = "#c9935a";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-18, -7.5);
    c.lineTo(10, -7.5);
    c.stroke();
    c.globalAlpha = alpha;

    // 樹皮の筋
    c.strokeStyle = "#4d2f14";
    c.lineWidth = 1.2;
    c.beginPath();
    for (const [x, y, length] of [
      [-20, -3.5, 8],
      [-6, -4, 11],
      [-17, 1, 5],
      [0, 0.5, 10],
      [-20.5, 5.5, 11],
      [-2.5, 6, 9],
      [-13, 8.5, 13],
    ] as const) {
      c.moveTo(x, y);
      c.lineTo(x + length, y);
    }
    c.stroke();

    // 節
    c.fillStyle = "#4d2f14";
    c.beginPath();
    c.ellipse(-6.5, 1.5, 3.3, 2.4, 0, 0, 7);
    c.fill();
    c.fillStyle = "#24150a";
    c.beginPath();
    c.ellipse(-6.5, 1.5, 1.4, 1, 0, 0, 7);
    c.fill();

    // 切り口と年輪
    c.fillStyle = "#e8cfa2";
    c.strokeStyle = SOOT;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(23, 0, 7, 11, 0, 0, 7);
    c.fill();
    c.stroke();
    c.strokeStyle = "#b98450";
    c.lineWidth = 1;
    for (const [rx, ry] of [
      [4.8, 8],
      [2.8, 4.8],
    ] as const) {
      c.beginPath();
      c.ellipse(23, 0, rx, ry, 0, 0, 7);
      c.stroke();
    }
    c.fillStyle = "#b98450";
    c.beginPath();
    c.ellipse(23, 0, 1, 1.8, 0, 0, 7);
    c.fill();
    c.strokeStyle = "#8a5a2b";
    c.beginPath();
    c.moveTo(23.5, -1);
    c.lineTo(27, -7.5);
    c.stroke();
    c.restore();
  }

  function drawParticle(c: CanvasRenderingContext2D, p: Particle, dt: number): void {
    const u = p.age / p.life;
    const floor = height - FLOOR;
    switch (p.kind) {
      case "dot": {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        c.globalAlpha = 1 - u;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, 7);
        c.fill();
        break;
      }
      case "puff": {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const r = p.size * (u < 0.25 ? u / 0.25 : 1 - ((u - 0.25) / 0.75) ** 2);
        if (r <= 0.5) break;
        c.globalAlpha = 1;
        c.fillStyle = SOOT;
        c.beginPath();
        c.arc(p.x, p.y, r + 2, 0, 7);
        c.fill();
        c.fillStyle = "#f6f3ec";
        c.beginPath();
        c.arc(p.x, p.y, r, 0, 7);
        c.fill();
        break;
      }
      case "petal": {
        p.y += p.vy * dt;
        p.turn += p.spin * dt;
        c.globalAlpha = u > 0.8 ? (1 - u) / 0.2 : 1;
        c.save();
        c.translate(p.x + Math.sin(p.age * p.sway + p.phase) * 30, p.y);
        c.rotate(p.turn);
        c.fillStyle = "#eba9a2";
        c.beginPath();
        c.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 7);
        c.fill();
        c.restore();
        break;
      }
      case "coin": {
        p.vy += 1100 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > floor) {
          p.y = floor;
          p.vy *= -0.5;
          p.vx *= 0.7;
        }
        const w = Math.abs(Math.cos(p.age * 9 + p.phase)) * p.size + 1;
        c.globalAlpha = u > 0.85 ? (1 - u) / 0.15 : 1;
        c.fillStyle = DEEP_SHU;
        c.beginPath();
        c.ellipse(p.x, p.y, w + 1.5, p.size + 1.5, 0, 0, 7);
        c.fill();
        c.fillStyle = GOLD;
        c.beginPath();
        c.ellipse(p.x, p.y, w, p.size, 0, 0, 7);
        c.fill();
        break;
      }
      case "log": {
        if (!still()) {
          p.vy += 1000 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.turn += p.spin * dt;
          if (p.y > floor) {
            p.y = floor;
            p.vy *= -0.38;
            p.vx *= 0.6;
            p.spin *= 0.4;
            if (Math.abs(p.vy) < 40) {
              p.vy = 0;
              p.spin = 0;
              p.turn *= 0.8;
            }
          }
        }
        drawLog(c, p, u > 0.8 ? (1 - u) / 0.2 : 1);
        break;
      }
      case "word": {
        c.globalAlpha = u < 0.15 ? u / 0.15 : u > 0.7 ? (1 - u) / 0.3 : 1;
        c.font = '800 19px "Shippori Mincho B1", serif';
        c.textAlign = "center";
        c.fillStyle = dark() ? GOLD : SHU;
        const x = Math.max(60, Math.min(width - 60, p.x));
        c.fillText(p.text, x, p.y - (still() ? 0 : u * 34));
        break;
      }
    }
  }

  function frame(now: number): void {
    if (!context) return;
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    const c = context;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    const fg = dark() ? LIGHT : INK;

    // 夜空。ページの上にかぶせて、花火を目立たせる
    if (night >= 0) {
      night += dt;
      const fade = Math.min(1, night / 0.3) * Math.min(1, (NIGHT_SEC - night) / 0.7);
      c.globalAlpha = Math.max(0, fade) * 0.88;
      c.fillStyle = NIGHT;
      c.fillRect(0, 0, width, height);
      c.globalAlpha = 1;
      if (night >= NIGHT_SEC) night = -1;
    }

    if (stains.length > 0) {
      c.fillStyle = fg;
      c.globalAlpha = 0.82;
      for (const stain of stains) {
        for (const [dx, dy, radius] of stain.blobs) {
          c.beginPath();
          c.arc(stain.x + dx, stain.y + dy, radius, 0, 7);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    }

    if (ambient !== "none" && !still()) {
      for (let i = 0; i < motes.length; i++) {
        const mote = motes[i];
        if (mote && !drawMote(c, mote, dt, fg)) motes[i] = newMote(ambient, false);
      }
      c.globalAlpha = 1;
    }

    for (const star of stuck) drawStar(c, star.x, star.y, star.turn, fg);

    if (dragon) {
      const d = dragon;
      d.t += dt;
      drawDragon(c, d, fg);
      if (d.t >= DRAGON_SEC) {
        dragon = null;
        d.onDone?.();
      }
    }

    for (let i = arrows.length - 1; i >= 0; i--) {
      const arrow = arrows[i];
      if (!arrow) continue;
      arrow.t += dt / ARROW_SEC;
      const q = Math.min(1, arrow.t);
      drawArrow(c, arrow, q, fg);
      if (q < 1) continue;
      arrows.splice(i, 1);
      burst(arrow.toX, arrow.toY, 6, fg, 120, 380);
      arrow.onLand?.();
    }

    for (let i = flying.length - 1; i >= 0; i--) {
      const star = flying[i];
      if (!star) continue;
      star.t += dt / THROW_SEC;
      const q = Math.min(1, star.t);
      const x = star.fromX + (star.toX - star.fromX) * q;
      const y = star.fromY + (star.toY - star.fromY) * q * q;
      drawStar(c, x, y, q * 16, fg);
      if (q < 1) continue;
      flying.splice(i, 1);
      stuck.push({ x: star.toX, y: star.toY, turn: random(0, 1.5) });
      if (stuck.length > STUCK_MAX) stuck.shift();
      burst(star.toX, star.toY, 7, fg, 150, 400);
      stage.classList.remove("shake");
      void stage.offsetWidth;
      stage.classList.add("shake");
      star.onLand?.();
    }

    particles = particles.filter((p) => {
      p.age += dt;
      if (p.age > p.life) return false;
      if (p.age >= 0) drawParticle(c, p, dt);
      return true;
    });
    c.globalAlpha = 1;

    if (brush) {
      const b = brush;
      b.t += dt / BRUSH_SEC;
      const p = Math.min(1, b.t);
      const eased = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
      if (p >= 0.5 && !b.swapped) {
        b.swapped = true;
        b.onCovered();
      }
      const lead = eased * (2.6 * width + 400) - 100;
      c.fillStyle = SOOT;
      b.bands.forEach((band, k) => {
        const head = lead + band.offset;
        const tail = head - band.width;
        c.globalAlpha = 1;
        c.fillRect(tail, k * 5, head - tail, 5.5);
        if (!band.dry) return;
        c.globalAlpha = band.alpha;
        c.fillRect(tail - 70, k * 5, 70, 3);
        c.fillRect(head, k * 5 + 1, 40, 2.5);
      });
      c.globalAlpha = 1;
      if (p >= 1) {
        brush = null;
        b.onDone();
      }
    }

    if (active()) {
      requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  resize();
  window.addEventListener("resize", resize);
  motion.addEventListener("change", kick);

  return {
    ink(x, y, power = 1) {
      if (still()) return;
      burst(x, y, Math.round(18 * power), dark() ? LIGHT : INK, 260 * (0.7 + 0.3 * power), 620);
      kick();
    },
    stain(x, y) {
      const blobs: Stain["blobs"] = [[0, 0, random(9, 17)]];
      for (let i = 0; i < 7; i++) {
        const angle = random(0, 6.28);
        const far = random(12, 44);
        blobs.push([Math.cos(angle) * far, Math.sin(angle) * far * 0.8, random(1.5, 6)]);
      }
      stains.push({ x, y, blobs });
      if (stains.length > STAIN_MAX) stains.shift();
      kick();
    },
    wipe() {
      stains.length = 0;
      dragon = null;
      night = -1;
      kick();
    },
    smoke(x, y) {
      if (still()) return;
      for (let i = 0; i < 11; i++) {
        const angle = (i / 11) * 6.28 + random(0, 0.5);
        const far = i < 3 ? random(0, 8) : random(14, 30);
        particles.push({
          kind: "puff",
          x: x + Math.cos(angle) * far,
          y: y + Math.sin(angle) * far * 0.7,
          vx: Math.cos(angle) * random(20, 60),
          vy: Math.sin(angle) * random(20, 60) - 20,
          age: -i * 0.012,
          life: random(0.6, 0.95),
          size: i < 3 ? random(20, 26) : random(11, 19),
        });
      }
      kick();
    },
    log(x, y) {
      particles.push({
        kind: "log",
        x,
        y,
        vx: random(-40, 40),
        vy: -150,
        turn: random(-0.4, 0.4),
        spin: random(-5, 5),
        age: still() ? 0 : -0.12,
        life: 2.6,
      });
      kick();
    },
    word(x, y, text) {
      particles.push({ kind: "word", x, y, age: 0, life: 1.3, text });
      kick();
    },
    party() {
      if (still()) return;
      for (let i = 0; i < 46; i++) {
        particles.push({
          kind: "petal",
          x: random(0, width),
          y: random(-160, -10),
          vy: random(60, 130) * Math.max(1, height / 500),
          sway: random(0.8, 2),
          phase: random(0, 6.28),
          turn: random(0, 6.28),
          spin: random(-3, 3),
          age: 0,
          life: random(3.5, 5.5),
          size: random(5, 9),
        });
      }
      for (let i = 0; i < 20; i++) {
        particles.push({
          kind: "coin",
          x: width / 2 + random(-20, 20),
          y: height * 0.45,
          vx: random(-240, 240),
          vy: random(-560, -260),
          phase: random(0, 6.28),
          age: 0,
          life: random(2.6, 3.6),
          size: random(7, 10),
        });
      }
      kick();
    },
    arrow(fromX, fromY, toX, toY, onLand) {
      if (still()) {
        onLand?.();
        return;
      }
      arrows.push({ fromX, fromY, toX, toY, t: 0, onLand });
      kick();
    },
    dragon(onDone) {
      if (dragon) return false;
      if (still()) {
        onDone?.();
        return true;
      }
      stains.length = 0;
      const [x, y] = dragonAt(0);
      burst(x, y, 40, dark() ? LIGHT : INK, 420, 500);
      dragon = { t: 0, onDone };
      kick();
      return true;
    },
    fireworks() {
      if (still()) return;
      night = 0;
      const colors = [GOLD, SHU, LIGHT, "#eba9a2", GOLD];
      for (let shell = 0; shell < 9; shell++) {
        const x = random(0.14, 0.86) * width;
        const y = random(0.14, 0.5) * height;
        const delay = 0.3 + shell * 0.27 + random(0, 0.12);
        const color = colors[shell % colors.length] ?? GOLD;
        const speed = random(190, 290);
        for (let i = 0; i < 38; i++) {
          const angle = (i / 38) * 6.28 + random(0, 0.1);
          const v = speed * random(0.72, 1);
          particles.push({
            kind: "dot",
            x,
            y,
            vx: Math.cos(angle) * v,
            vy: Math.sin(angle) * v,
            gravity: 150,
            age: -delay,
            life: random(0.9, 1.5),
            size: random(1.8, 3.4),
            color,
          });
        }
      }
      kick();
    },
    throwStar(x, y, onLand) {
      if (still()) {
        onLand?.();
        return;
      }
      flying.push({
        fromX: x < width / 2 ? -24 : width + 24,
        fromY: y - random(30, 90),
        toX: x,
        toY: y,
        t: 0,
        onLand,
      });
      kick();
    },
    brush(onCovered, onDone) {
      const bands: Band[] = [];
      for (let k = 0; k < Math.ceil(height / 5); k++) {
        bands.push({
          offset: random(0, 90),
          width: 1.3 * width + 190 + random(0, 0.15 * width),
          dry: Math.random() < 0.14,
          alpha: random(0.5, 0.9),
        });
      }
      brush = { t: 0, bands, swapped: false, onCovered, onDone };
      kick();
    },
    ambient(kind) {
      if (kind !== ambient) {
        ambient = kind;
        motes = Array.from({ length: MOTE_COUNT[kind] }, () => newMote(kind, true));
      }
      kick();
    },
    redraw: kick,
  };
}
