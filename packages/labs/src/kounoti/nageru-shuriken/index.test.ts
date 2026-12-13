import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import NageruShuriken, { isControl, startFor } from "./index";

const TAG = "test-nageru-shuriken";

function mount(html: string): NageruShuriken {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as NageruShuriken;
  el.random = () => 0.5;
  return el;
}

function stars(el: HTMLElement): HTMLElement[] {
  return Array.from(el.shadowRoot?.querySelectorAll<HTMLElement>(".star") ?? []);
}

function body(el: HTMLElement): HTMLElement {
  return el.shadowRoot?.querySelector(".body") as HTMLElement;
}

function click(target: Element, x = 40, y = 30): void {
  target.dispatchEvent(
    new MouseEvent("click", { bubbles: true, composed: true, clientX: x, clientY: y }),
  );
}

/** 飛んで刺さるまでを、既定の速さで進める */
const FLIGHT = 240;

describe("startFor", () => {
  it("近い方の横の端の、外から飛ばす", () => {
    expect(startFor(20, 50, 200, 22, 0.5).x).toBeLessThan(0);
    expect(startFor(180, 50, 200, 22, 0.5).x).toBeGreaterThan(200);
  });

  it("狙う所より 30〜90px 上から飛ばし、弧を描いて落とす", () => {
    expect(startFor(20, 50, 200, 22, 0).y).toBe(20);
    expect(startFor(20, 50, 200, 22, 0.5).y).toBe(-10);
    expect(startFor(20, 50, 200, 22, 0.999).y).toBeGreaterThan(-40);
  });
});

describe("isControl", () => {
  it("押せる物と、入力する物は、操作する物とみなす", () => {
    document.body.innerHTML = `<div id="box"><button id="b">押す</button><a id="a" href="#x">先</a><input id="i"><p id="p">文</p><span id="s" role="button">役</span></div>`;
    const box = document.getElementById("box") as HTMLElement;
    const at = (id: string): EventTarget[] => [document.getElementById(id) as HTMLElement, box];
    expect(isControl(at("b"), box)).toBe(true);
    expect(isControl(at("a"), box)).toBe(true);
    expect(isControl(at("i"), box)).toBe(true);
    expect(isControl(at("s"), box)).toBe(true);
    expect(isControl(at("p"), box)).toBe(false);
  });

  it("この部品より外の物は、見ない", () => {
    document.body.innerHTML = `<button id="outer"><div id="box"><p id="p">文</p></div></button>`;
    const box = document.getElementById("box") as HTMLElement;
    const path = [
      document.getElementById("p") as HTMLElement,
      box,
      document.getElementById("outer") as HTMLElement,
    ];
    expect(isControl(path, box)).toBe(false);
  });
});

describe("nageru-shuriken", () => {
  beforeAll(() => {
    if (!customElements.get(TAG)) customElements.define(TAG, NageruShuriken);
  });
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("中を押すと、手裏剣が飛び、刺さる。投げた時と刺さった時に、位置を知らせる", () => {
    const el = mount(`<${TAG}><p>的</p></${TAG}>`);
    const seen: string[] = [];
    el.addEventListener("throw", (event) => {
      const { x, y } = (event as CustomEvent).detail;
      seen.push(`throw ${x},${y}`);
    });
    el.addEventListener("hit", (event) => {
      const { x, y } = (event as CustomEvent).detail;
      seen.push(`hit ${x},${y}`);
    });

    click(el.firstElementChild as Element, 40, 30);
    expect(stars(el)).toHaveLength(1);
    expect(stars(el)[0]?.classList.contains("fly")).toBe(true);
    expect(seen).toEqual(["throw 40,30"]);

    vi.advanceTimersByTime(FLIGHT);
    expect(stars(el)[0]?.classList.contains("stuck")).toBe(true);
    expect(seen).toEqual(["throw 40,30", "hit 40,30"]);
  });

  it("刺さった時に、中身が揺れる。粒などは出さない", () => {
    const el = mount(`<${TAG}><p>的</p></${TAG}>`);
    click(el, 40, 30);
    expect(body(el).classList.contains("shake")).toBe(false);

    vi.advanceTimersByTime(FLIGHT);
    expect(body(el).classList.contains("shake")).toBe(true);
    expect(el.shadowRoot?.querySelector(".sky")?.children).toHaveLength(1);

    vi.advanceTimersByTime(1000);
    expect(body(el).classList.contains("shake")).toBe(false);
    expect(stars(el)).toHaveLength(1);
  });

  it("no-shake を書くと、揺らさない", () => {
    const el = mount(`<${TAG} no-shake><p>的</p></${TAG}>`);
    click(el, 40, 30);
    vi.advanceTimersByTime(FLIGHT);
    expect(body(el).classList.contains("shake")).toBe(false);
  });

  it("刺さった手裏剣は、5 秒たつと消える。stay で、時間を変えられる", () => {
    const el = mount(`<${TAG}><p>的</p></${TAG}>`);
    click(el, 40, 30);
    vi.advanceTimersByTime(FLIGHT + 4900);
    expect(stars(el)).toHaveLength(1);
    vi.advanceTimersByTime(100 + 400);
    expect(stars(el)).toHaveLength(0);

    el.setAttribute("stay", "1000");
    click(el, 40, 30);
    vi.advanceTimersByTime(FLIGHT + 1000 + 400);
    expect(stars(el)).toHaveLength(0);
  });

  it('stay="0" を書くと、消えずに残る', () => {
    const el = mount(`<${TAG} stay="0"><p>的</p></${TAG}>`);
    click(el, 40, 30);
    vi.advanceTimersByTime(60000);
    expect(stars(el)).toHaveLength(1);
  });

  it("刺さる所は、押した位置になる", () => {
    const el = mount(`<${TAG}><p>的</p></${TAG}>`);
    click(el, 70, 12);
    const star = stars(el)[0];
    expect(star?.style.getPropertyValue("--x")).toBe("70px");
    expect(star?.style.getPropertyValue("--y")).toBe("12px");
  });

  it("ボタンなどの上では、投げない。always を書くと、投げる", () => {
    const el = mount(`<${TAG}><button>押す</button></${TAG}>`);
    click(el.firstElementChild as Element);
    expect(stars(el)).toHaveLength(0);

    el.setAttribute("always", "");
    click(el.firstElementChild as Element);
    expect(stars(el)).toHaveLength(1);
  });

  it("always の時に、キーボードなどで押すと、位置が無いので、押した物の真ん中に刺さる", () => {
    const el = mount(`<${TAG} always><button>押す</button></${TAG}>`);
    const button = el.firstElementChild as HTMLElement;
    el.getBoundingClientRect = () => new DOMRect(100, 50, 300, 200);
    button.getBoundingClientRect = () => new DOMRect(200, 100, 100, 40);
    const thrown = vi.fn();
    el.addEventListener("throw", thrown);

    button.click();
    expect(thrown.mock.calls[0]?.[0].detail).toEqual({ x: 150, y: 70 });
  });

  it("disabled の間は、投げない", () => {
    const el = mount(`<${TAG} disabled><p>的</p></${TAG}>`);
    click(el);
    expect(stars(el)).toHaveLength(0);
    el.removeAttribute("disabled");
    click(el);
    expect(stars(el)).toHaveLength(1);
  });

  it("max を超えると、古い物から消える", () => {
    const el = mount(`<${TAG} max="2"><p>的</p></${TAG}>`);
    click(el, 10, 10);
    click(el, 20, 20);
    click(el, 30, 30);
    vi.advanceTimersByTime(2000);
    const left = stars(el).map((star) => star.style.getPropertyValue("--x"));
    expect(left).toEqual(["20px", "30px"]);
  });

  it("speed で、飛ぶ時間を変えられる", () => {
    const el = mount(`<${TAG} speed="600"><p>的</p></${TAG}>`);
    click(el);
    vi.advanceTimersByTime(FLIGHT);
    expect(stars(el)[0]?.classList.contains("stuck")).toBe(false);
    vi.advanceTimersByTime(600 - FLIGHT);
    expect(stars(el)[0]?.classList.contains("stuck")).toBe(true);
  });

  it("variant で、刃の数を変える", () => {
    const el = mount(`<${TAG} variant="happo"><p>的</p></${TAG}>`);
    click(el);
    expect(stars(el)[0]?.classList.contains("happo")).toBe(true);
  });

  it("throwAt() で、押さなくても投げられる。clear() で、全部消える", () => {
    const el = mount(`<${TAG}><p>的</p></${TAG}>`);
    el.throwAt(15, 25);
    el.throwAt(35, 45);
    expect(stars(el)).toHaveLength(2);
    el.clear();
    expect(stars(el)).toHaveLength(0);
  });

  it('scope="page" では、ページのどこを押しても投げる。この部品の箱の外は除く', () => {
    const el = mount(`<${TAG} scope="page"></${TAG}><p id="far">外の文</p>`);
    el.getBoundingClientRect = () =>
      ({ left: 100, top: 50, right: 300, bottom: 250, width: 200, height: 200 }) as DOMRect;
    const far = document.getElementById("far") as HTMLElement;

    click(far, 150, 80);
    expect(stars(el)).toHaveLength(1);
    expect(stars(el)[0]?.style.getPropertyValue("--x")).toBe("50px");
    expect(stars(el)[0]?.style.getPropertyValue("--y")).toBe("30px");

    click(far, 20, 20);
    expect(stars(el)).toHaveLength(1);
  });

  it('scope="page" でも、ページのボタンの上では投げない', () => {
    const el = mount(`<${TAG} scope="page"></${TAG}><button id="go">進む</button>`);
    el.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 300, bottom: 300, width: 300, height: 300 }) as DOMRect;
    click(document.getElementById("go") as HTMLElement, 40, 40);
    expect(stars(el)).toHaveLength(0);
  });

  it("外した後は、刺さった知らせを出さず、ページの押下も見ない", () => {
    const el = mount(`<${TAG} scope="page"></${TAG}><p id="far">外の文</p>`);
    el.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 300, bottom: 300, width: 300, height: 300 }) as DOMRect;
    const hit = vi.fn();
    el.addEventListener("hit", hit);
    const far = document.getElementById("far") as HTMLElement;
    click(far, 10, 10);
    el.remove();
    vi.advanceTimersByTime(2000);
    expect(hit).not.toHaveBeenCalled();

    const thrown = vi.spyOn(el, "throwAt");
    click(far, 10, 10);
    expect(thrown).not.toHaveBeenCalled();
  });

  it("外すと、残っていた手裏剣も片付ける", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const parent = el.parentElement as HTMLElement;
    el.throwAt(40, 30);
    vi.advanceTimersByTime(FLIGHT);
    el.throwAt(60, 30);
    el.remove();
    parent.append(el);
    expect(stars(el)).toHaveLength(0);
  });

  it("飛んでいる間に消した手裏剣は、刺さった知らせを出さず、揺らさない", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    const hit = vi.fn();
    el.addEventListener("hit", hit);
    el.throwAt(40, 30);
    el.clear();
    vi.advanceTimersByTime(FLIGHT);
    expect(hit).not.toHaveBeenCalled();
    expect(body(el).classList.contains("shake")).toBe(false);
  });
});
