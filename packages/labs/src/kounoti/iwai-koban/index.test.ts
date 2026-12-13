import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import IwaiKoban, { type Coin, makeCoins, stepCoin } from "./index";

const TAG = "test-iwai-koban";

function mount(html: string): IwaiKoban {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as IwaiKoban;
  el.random = () => 0.5;
  return el;
}

function coin(over: Partial<Coin> = {}): Coin {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    turn: 0,
    spin: 2,
    phase: 0,
    age: 0,
    life: 4,
    size: 12,
    ...over,
  };
}

/** 「動きを減らす」の設定を、入れたり外したりする */
function reduceMotion(on: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: on, media: query }));
}

describe("makeCoins", () => {
  it("6 割ほどは、狙った所で弾ける。残りは、上の端の外から降る", () => {
    const coins = makeCoins(400, 200, 84, 46, () => 0.5);
    expect(coins).toHaveLength(46);
    const burst = coins.filter((c) => c.y === 84);
    const rain = coins.filter((c) => c.y < 0);
    expect(burst).toHaveLength(28);
    expect(rain).toHaveLength(18);
  });

  it("数を変えても、弾ける分と降る分の割合は保つ", () => {
    const coins = makeCoins(400, 200, 84, 10, () => 0.5);
    expect(coins).toHaveLength(10);
    expect(coins.filter((c) => c.y === 84)).toHaveLength(6);
  });

  it("弾ける小判は、狙った所の近くから、左右へ散る", () => {
    const left = makeCoins(400, 200, 84, 46, () => 0)[0] as Coin;
    const right = makeCoins(400, 200, 84, 46, () => 0.999)[0] as Coin;
    expect(Math.abs(left.x - 200)).toBeLessThanOrEqual(24);
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
  });
});

describe("stepCoin", () => {
  it("下へ引かれて、落ちる速さが増す", () => {
    const c = coin({ vy: 0 });
    stepCoin(c, 0.1, 500);
    expect(c.vy).toBeGreaterThan(0);
    expect(c.y).toBeGreaterThan(0);
    expect(c.age).toBeCloseTo(0.1);
  });

  it("床に当たると、弱く跳ね返る", () => {
    const c = coin({ y: 499, vy: 300, vx: 100 });
    stepCoin(c, 0.1, 500);
    expect(c.y).toBe(500);
    expect(c.vy).toBeLessThan(0);
    expect(Math.abs(c.vy)).toBeLessThan(300);
    expect(c.vx).toBeLessThan(100);
  });
});

describe("iwai-koban", () => {
  beforeAll(() => {
    if (!customElements.get(TAG)) customElements.define(TAG, IwaiKoban);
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

  it("fire() で始まり、小判が消えきると done を知らせる", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);

    el.fire();
    expect(el.running).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(done).not.toHaveBeenCalled();

    vi.advanceTimersByTime(6000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(el.running).toBe(false);
  });

  it("続けて fire() しても、done は、全部が消えた時に 1 度だけ出る", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const done = vi.fn();
    el.addEventListener("done", done);
    el.fire();
    vi.advanceTimersByTime(2000);
    el.fire();
    vi.advanceTimersByTime(8000);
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

  it("キーボードなどで押した時は、位置が無いので、押した物の真ん中で祝う", () => {
    const el = mount(`<${TAG}><button>任務完了</button></${TAG}>`);
    const button = el.firstElementChild as HTMLElement;
    el.getBoundingClientRect = () => new DOMRect(100, 400, 300, 200);
    button.getBoundingClientRect = () => new DOMRect(200, 500, 100, 40);
    const fire = vi.spyOn(el, "fire");

    button.click();
    expect(fire).toHaveBeenCalledWith(150, 120);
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

  it("「動きを減らす」の時は、降らせずに、少しの間だけ見せて done を知らせる", () => {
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
