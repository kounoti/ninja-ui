import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import IwaiHanabi, { makeShell, planShells, type Spark, stepSpark } from "./index";

const TAG = "test-iwai-hanabi";

function mount(html: string): IwaiHanabi {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as IwaiHanabi;
  el.random = () => 0.5;
  return el;
}

/** 「動きを減らす」の設定を、入れたり外したりする */
function reduceMotion(on: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: on, media: query }));
}

describe("planShells", () => {
  it("決めた数だけ、箱の上半分に、少しずつ遅らせて上げる", () => {
    const shells = planShells(400, 600, 9, Math.random);
    expect(shells).toHaveLength(9);
    for (const shell of shells) {
      expect(shell.x).toBeGreaterThanOrEqual(400 * 0.14);
      expect(shell.x).toBeLessThanOrEqual(400 * 0.86);
      expect(shell.y).toBeGreaterThanOrEqual(600 * 0.14);
      expect(shell.y).toBeLessThanOrEqual(600 * 0.5);
    }
    const delays = shells.map((shell) => shell.delay);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(delays[0]).toBeGreaterThan(0);
  });
});

describe("makeShell", () => {
  it("1 発は、38 個の粒が、丸く四方へ散る", () => {
    const sparks = makeShell(100, 80, 0.5, "#e0b860", () => 0.5);
    expect(sparks).toHaveLength(38);
    expect(sparks.every((s) => s.x === 100 && s.y === 80 && s.color === "#e0b860")).toBe(true);
    expect(sparks.some((s) => s.vx > 0)).toBe(true);
    expect(sparks.some((s) => s.vx < 0)).toBe(true);
    expect(sparks.some((s) => s.vy > 0)).toBe(true);
    expect(sparks.some((s) => s.vy < 0)).toBe(true);
  });

  it("開くまでは、粒は待っている(年齢が負)", () => {
    const first = makeShell(100, 80, 0.5, "#e0b860", () => 0.5)[0] as Spark;
    expect(first.age).toBe(-0.5);
  });
});

describe("stepSpark", () => {
  it("待っている間は動かず、開いた後は、散りながら少し落ちる", () => {
    const spark: Spark = {
      x: 0,
      y: 0,
      vx: 100,
      vy: 0,
      age: -0.2,
      life: 1,
      size: 2,
      color: "#fff",
    };
    stepSpark(spark, 0.1);
    expect(spark.x).toBe(0);
    expect(spark.age).toBeCloseTo(-0.1);

    stepSpark(spark, 0.2);
    stepSpark(spark, 0.1);
    expect(spark.x).toBeGreaterThan(0);
    expect(spark.vy).toBeGreaterThan(0);
  });
});

describe("iwai-hanabi", () => {
  beforeAll(() => {
    if (!customElements.get(TAG)) customElements.define(TAG, IwaiHanabi);
  });
  beforeEach(() => {
    vi.useFakeTimers();
    reduceMotion(false);
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("fire() で上がり始め、全部が消えると done を知らせる", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);

    el.fire();
    expect(el.running).toBe(true);
    vi.advanceTimersByTime(1500);
    expect(done).not.toHaveBeenCalled();

    vi.advanceTimersByTime(6000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(el.running).toBe(false);
  });

  it("位置を渡すと、そこに 1 発だけ上げる。すぐに終わる", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);
    el.fire(120, 60);
    vi.advanceTimersByTime(2600);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("包んだ物を押すと、祝う。manual を書くと、押しても祝わない", () => {
    const el = mount(`<${TAG} manual><button>任務完了</button></${TAG}>`);
    const button = el.firstElementChild as HTMLElement;
    button.click();
    expect(el.running).toBe(false);

    el.removeAttribute("manual");
    button.click();
    expect(el.running).toBe(true);
  });

  it("stop() で、すぐに止まる。done は出さない", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);
    el.fire();
    el.stop();
    expect(el.running).toBe(false);
    vi.advanceTimersByTime(8000);
    expect(done).not.toHaveBeenCalled();
  });

  it("外した後は、done を出さない", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);
    el.fire();
    el.remove();
    vi.advanceTimersByTime(8000);
    expect(done).not.toHaveBeenCalled();
  });

  it("「動きを減らす」の時は、上げずに、開いた形を少しの間だけ見せて done を知らせる", () => {
    reduceMotion(true);
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);
    el.fire();
    expect(el.running).toBe(true);
    vi.advanceTimersByTime(1600);
    expect(done).toHaveBeenCalledTimes(1);
    expect(el.running).toBe(false);
  });
});
