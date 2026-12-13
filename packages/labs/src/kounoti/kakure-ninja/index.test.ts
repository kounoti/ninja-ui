import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import KakureNinja, { parseSpots, pickRank, sizeFor } from "./index";

const TAG = "test-kakure-ninja";

function mount(html: string, roll = 0.99): KakureNinja {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as KakureNinja;
  el.random = () => roll;
  return el;
}

function ninja(el: HTMLElement): HTMLButtonElement {
  return el.shadowRoot?.querySelector(".nin") as HTMLButtonElement;
}

describe("pickRank", () => {
  it("出る割合に従って、位を選ぶ", () => {
    expect(pickRank([60, 30, 10], 0)).toBe("genin");
    expect(pickRank([60, 30, 10], 0.59)).toBe("genin");
    expect(pickRank([60, 30, 10], 0.6)).toBe("chunin");
    expect(pickRank([60, 30, 10], 0.89)).toBe("chunin");
    expect(pickRank([60, 30, 10], 0.9)).toBe("jonin");
    expect(pickRank([0, 0, 1], 0)).toBe("jonin");
  });

  it("割合が読めない時は、下忍にする", () => {
    expect(pickRank([], 0.5)).toBe("genin");
    expect(pickRank([-1, Number.NaN, 0], 0.5)).toBe("genin");
  });
});

describe("parseSpots", () => {
  it("縁と位置を読む。読めない物は捨てる", () => {
    expect(parseSpots("top 25%, right 40% , middle 10%, left")).toEqual([
      ["top", "25%"],
      ["right", "40%"],
      ["left", "50%"],
    ]);
  });

  it("1 つも読めなければ、既定の並びを返す", () => {
    expect(parseSpots(null).length).toBeGreaterThan(1);
    expect(parseSpots("nowhere")).toEqual(parseSpots(null));
  });
});

describe("sizeFor", () => {
  it("書いた大きさは、縁の長さに関わらず、そのまま使う", () => {
    expect(sizeFor(20, "s")).toBe(30);
    expect(sizeFor(20, "m")).toBe(46);
    expect(sizeFor(20, "L")).toBe(60);
  });

  it("書かなければ、縁の長さに合わせて縮む。上限は m、下限は s", () => {
    expect(sizeFor(300, null)).toBe(46);
    expect(sizeFor(36, null)).toBe(36);
    expect(sizeFor(30, "auto")).toBe(30);
  });

  it("縁が s より短ければ、出せない。長さが分からなければ、m にする", () => {
    expect(sizeFor(29, null)).toBeNull();
    expect(sizeFor(0, null)).toBe(46);
  });
});

/** happy-dom は大きさを測れないので、包んだ物の箱を決め打ちで与える */
function sized(el: KakureNinja, width: number, height: number): void {
  const target = el.firstElementChild as HTMLElement;
  Object.defineProperties(target, {
    offsetParent: { get: () => el },
    offsetWidth: { get: () => width },
    offsetHeight: { get: () => height },
    offsetLeft: { get: () => 0 },
    offsetTop: { get: () => 0 },
  });
}

function scale(el: HTMLElement): number {
  return Number(ninja(el).closest<HTMLElement>(".hole")?.style.getPropertyValue("--k"));
}

describe("kakure-ninja", () => {
  beforeAll(() => {
    if (!customElements.get(TAG)) customElements.define(TAG, KakureNinja);
  });
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("位を書くと、その位になる。書かなければ、割合で決まる", () => {
    const fixed = mount(`<${TAG} rank="jonin"></${TAG}>`);
    expect(fixed.getAttribute("showing")).toBe("jonin");
    expect(ninja(fixed).getAttribute("aria-label")).toBe("隠れている上忍");

    const drawn = mount(`<${TAG}></${TAG}>`);
    drawn.random = () => 0.7;
    drawn.reset();
    expect(drawn.getAttribute("showing")).toBe("chunin");
    drawn.setAttribute("odds", "0 0 1");
    expect(drawn.getAttribute("showing")).toBe("jonin");
  });

  it("少しして顔を出し、peek を出す。顔を出す前は押せない", () => {
    const el = mount(`<${TAG} rank="genin" spots="right 40%"></${TAG}>`);
    const peek = vi.fn();
    const found = vi.fn();
    el.addEventListener("peek", peek);
    el.addEventListener("found", found);
    ninja(el).click();
    expect(found).not.toHaveBeenCalled();

    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);
    expect(ninja(el).closest(".hole")?.classList.contains("right")).toBe(true);
    expect(ninja(el).closest<HTMLElement>(".hole")?.style.getPropertyValue("--pos")).toBe("40%");
    expect(peek).toHaveBeenCalledTimes(1);
  });

  it("変わり身で逃げ、次の場所へ移る。回数を使い切ると、必ず見つかる", () => {
    const el = mount(`<${TAG} rank="genin" spots="top 20%, left 60%" once></${TAG}>`, 0);
    const kawarimi = vi.fn();
    const found = vi.fn();
    el.addEventListener("kawarimi", kawarimi);
    el.addEventListener("found", found);
    vi.advanceTimersByTime(900);
    ninja(el).click();
    expect(kawarimi).toHaveBeenCalledTimes(1);
    expect(el.hasAttribute("found")).toBe(false);
    expect(el.shadowRoot?.querySelector(".word")?.textContent).toBe("変わり身!");

    vi.advanceTimersByTime(500 + 600);
    expect(ninja(el).closest(".hole")?.classList.contains("left")).toBe(true);
    expect(ninja(el).classList.contains("out")).toBe(true);
    ninja(el).click();
    expect(kawarimi).toHaveBeenCalledTimes(1);
    expect(found).toHaveBeenCalledTimes(1);
    expect(found.mock.calls[0]?.[0].detail.rank).toBe("genin");
    expect(el.hasAttribute("found")).toBe(true);
    expect(el.shadowRoot?.querySelector("[role=status]")?.textContent).toBe("下忍を見つけた");

    vi.advanceTimersByTime(60_000);
    expect(el.hasAttribute("found")).toBe(true);
    expect(ninja(el).hidden).toBe(true);
  });

  it("中忍は、時間が経つと引っ込み、次の場所で顔を出す", () => {
    const el = mount(`<${TAG} rank="chunin" spots="top 20%, right 50%"></${TAG}>`);
    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);
    vi.advanceTimersByTime(3200);
    expect(ninja(el).classList.contains("out")).toBe(false);
    vi.advanceTimersByTime(450 + 700);
    expect(ninja(el).closest(".hole")?.classList.contains("right")).toBe(true);
    expect(ninja(el).classList.contains("out")).toBe(true);
  });

  it("見つけると、少しして、次の忍者が来る。位は決め直す", () => {
    const el = mount(`<${TAG}></${TAG}>`);
    el.random = () => 0.99;
    el.reset();
    expect(el.getAttribute("showing")).toBe("jonin");
    vi.advanceTimersByTime(900);
    ninja(el).click();
    expect(el.hasAttribute("found")).toBe(true);

    el.random = () => 0.1;
    vi.advanceTimersByTime(450 + 3200);
    expect(el.hasAttribute("found")).toBe(false);
    expect(el.getAttribute("showing")).toBe("genin");
  });

  it("キーボードで見つけた後、焦点は包んだ中身の側へ移る。変わり身の間は、忍者に残る", () => {
    const el = mount(`<${TAG} rank="jonin"><p>中身</p></${TAG}>`, 0);
    vi.advanceTimersByTime(1000);
    ninja(el).focus();
    ninja(el).click();
    expect(el.shadowRoot?.activeElement).toBe(ninja(el));

    el.random = () => 0.99;
    vi.advanceTimersByTime(1200);
    ninja(el).click();
    vi.advanceTimersByTime(500);
    expect(ninja(el).hidden).toBe(true);
    expect(el.shadowRoot?.activeElement).toBe(el.shadowRoot?.querySelector(".body"));
  });

  it("内部の変数を、包んだ中身へ伝わる所(host)に置かない", () => {
    const el = mount(`<${TAG} rank="genin"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(1000);
    ninja(el).click();
    expect(el.getAttribute("style") ?? "").not.toContain("--");

    const css = el.shadowRoot?.querySelector("style")?.textContent ?? "";
    const hostRules = [...css.matchAll(/:host[^{]*\{([^}]*)\}/g)].map((rule) => rule[1]);
    expect(hostRules.length).toBeGreaterThan(0);
    for (const body of hostRules) expect(body).not.toMatch(/(^|[\s;])--[\w-]+\s*:/);
  });

  it("包んだ中身は、ふだんは焦点を受けない", () => {
    const el = mount(`<${TAG} rank="genin"><p>中身</p></${TAG}>`);
    expect(el.shadowRoot?.querySelector(".body")?.hasAttribute("tabindex")).toBe(false);
  });

  it("繋がっていない時の reset は、何も始めない", () => {
    const el = mount(`<${TAG} rank="chunin"></${TAG}>`);
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
    el.reset();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("odds が空なら既定の割合を使う。rank は大文字でも読む", () => {
    const blank = mount(`<${TAG} odds=""></${TAG}>`);
    blank.reset();
    expect(blank.getAttribute("showing")).toBe("jonin");

    const upper = mount(`<${TAG} rank="Chunin"></${TAG}>`, 0);
    expect(upper.getAttribute("showing")).toBe("chunin");
  });

  it("size を書くと、その大きさで出る", () => {
    const large = mount(`<${TAG} rank="genin" size="l"><p>中身</p></${TAG}>`);
    expect(scale(large)).toBeCloseTo(60 / 46);
    const small = mount(`<${TAG} rank="genin" size="s"><p>中身</p></${TAG}>`);
    expect(scale(small)).toBeCloseTo(30 / 46);
  });

  it("size を書かなければ、出る縁の長さに合わせて縮む", () => {
    const el = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><button>送信</button></${TAG}>`,
    );
    sized(el, 120, 36);
    el.reset();
    expect(ninja(el).closest(".hole")?.classList.contains("left")).toBe(true);
    expect(scale(el)).toBeCloseTo(36 / 46);

    el.random = () => 0;
    vi.advanceTimersByTime(900);
    ninja(el).click();
    vi.advanceTimersByTime(1200);
    expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);
    expect(scale(el)).toBe(1);
  });

  it("短すぎる縁は飛ばす。どの縁も短ければ、s で出す", () => {
    const el = mount(`<${TAG} rank="genin" spots="left 50%, top 50%"><p>札</p></${TAG}>`);
    sized(el, 120, 20);
    el.reset();
    expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);
    expect(scale(el)).toBe(1);

    const tiny = mount(`<${TAG} rank="genin" spots="left 50%, top 50%"><p>点</p></${TAG}>`);
    sized(tiny, 20, 20);
    tiny.reset();
    expect(ninja(tiny).closest(".hole")?.classList.contains("left")).toBe(true);
    expect(scale(tiny)).toBeCloseTo(30 / 46);
  });
});
