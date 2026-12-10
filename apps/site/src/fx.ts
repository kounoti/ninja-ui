/**
 * 舞台の上に重ねる絵(canvas)。
 *
 * 部品が担わない仕掛けを描く。木の葉、投げた手裏剣、墨のしぶき、煙、丸太、桜吹雪と小判、
 * 部屋を替える時の墨の刷毛。描く物が無くなったら、描き直しを止める。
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
const STUCK_MAX = 12;
const LEAVES = 14;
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

interface Leaf {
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
interface Flying {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  onLand?: () => void;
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
  /** 墨のしぶき */
  ink(x: number, y: number): void;
  /** 忍者が消える時の煙 */
  smoke(x: number, y: number): void;
  /** 変わり身の丸太 */
  log(x: number, y: number): void;
  /** 浮かんで消える字 */
  word(x: number, y: number, text: string): void;
  /** 桜吹雪と小判 */
  party(): void;
  /** 手裏剣を投げる。刺さった時に onLand を呼ぶ */
  throwStar(x: number, y: number, onLand?: () => void): void;
  /** 墨の刷毛。画面が隠れた時に onCovered、通り過ぎたら onDone を呼ぶ */
  brush(onCovered: () => void, onDone: () => void): void;
  /** 木の葉を舞わせるか */
  leaves(on: boolean): void;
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
  let leafList: Leaf[] = [];
  let leavesOn = false;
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

  function newLeaf(anywhere: boolean): Leaf {
    return {
      x: random(-0.1, 1.1),
      y: anywhere ? random(0, height) : -20,
      size: random(5, 12),
      fall: random(22, 52),
      sway: random(0.6, 2),
      phase: random(0, 6.28),
      turn: random(0, 6.28),
      spin: random(-1.2, 1.2),
      color: Math.random() < 0.3 ? SHU : INK,
      alpha: random(0.3, 0.65),
    };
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
    return particles.length > 0 || flying.length > 0 || brush !== null || (leavesOn && !still());
  }

  function kick(): void {
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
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

  function drawLog(c: CanvasRenderingContext2D, log: Log, alpha: number): void {
    c.save();
    c.translate(log.x, log.y);
    c.rotate(log.turn);
    c.globalAlpha = alpha;
    c.fillStyle = SOOT;
    c.beginPath();
    c.roundRect(-27, -12, 54, 24, 6);
    c.fill();
    c.fillStyle = "#8a5a2b";
    c.beginPath();
    c.roundRect(-25, -10, 50, 20, 5);
    c.fill();
    c.fillStyle = "#6b4420";
    c.fillRect(-12, -6, 16, 2);
    c.fillRect(-2, 3, 14, 2);
    c.fillStyle = SOOT;
    c.beginPath();
    c.ellipse(21, 0, 7, 11.5, 0, 0, 7);
    c.fill();
    c.fillStyle = "#e2c79a";
    c.beginPath();
    c.ellipse(21, 0, 5, 9.5, 0, 0, 7);
    c.fill();
    c.strokeStyle = "#8a5a2b";
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(21, 0, 2.4, 5, 0, 0, 7);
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

    if (leavesOn && !still()) {
      leafList = leafList.map((leaf) => {
        leaf.y += leaf.fall * dt;
        leaf.turn += leaf.spin * dt;
        if (leaf.y > height + 20) return newLeaf(false);
        const x = leaf.x * width + Math.sin(clock * leaf.sway + leaf.phase) * 26;
        c.save();
        c.translate(x, leaf.y);
        c.rotate(leaf.turn);
        c.globalAlpha = leaf.alpha;
        c.fillStyle = leaf.color;
        c.beginPath();
        c.moveTo(-leaf.size, 0);
        c.quadraticCurveTo(0, -leaf.size * 0.7, leaf.size, 0);
        c.quadraticCurveTo(0, leaf.size * 0.7, -leaf.size, 0);
        c.fill();
        c.restore();
        return leaf;
      });
      c.globalAlpha = 1;
    }

    for (const star of stuck) drawStar(c, star.x, star.y, star.turn, fg);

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
    ink(x, y) {
      if (still()) return;
      burst(x, y, 18, dark() ? LIGHT : INK, 260, 620);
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
    leaves(on) {
      leavesOn = on;
      if (on && leafList.length === 0) {
        leafList = Array.from({ length: LEAVES }, () => newLeaf(true));
      }
      kick();
    },
    redraw: kick,
  };
}
