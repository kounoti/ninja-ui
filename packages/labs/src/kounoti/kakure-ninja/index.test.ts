import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import KakureNinja, { awayFrom, parseSpots, pickRank, sizeFor } from "./index";

const TAG = "test-kakure-ninja";

function mount(html: string, roll = 0.99): KakureNinja {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as KakureNinja;
  el.random = () => roll;
  return el;
}

/** 枠の置き場所を「top left width height」で返す */
function placed(el: HTMLElement): string {
  const style = el.shadowRoot?.querySelector<HTMLElement>(".frame")?.style;
  return [style?.top, style?.left, style?.width, style?.height].join(" ");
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
    expect(sizeFor(300, "constructor")).toBe(46);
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
    const fixed = mount(`<${TAG} rank="jonin"><p>中身</p></${TAG}>`);
    expect(fixed.getAttribute("showing")).toBe("jonin");
    expect(ninja(fixed).getAttribute("aria-label")).toBe("隠れている上忍");

    const drawn = mount(`<${TAG}><p>中身</p></${TAG}>`);
    drawn.random = () => 0.7;
    drawn.reset();
    expect(drawn.getAttribute("showing")).toBe("chunin");
    drawn.setAttribute("odds", "0 0 1");
    expect(drawn.getAttribute("showing")).toBe("jonin");
  });

  it("少しして顔を出し、peek を出す。顔を出す前は押せない", () => {
    const el = mount(`<${TAG} rank="genin" spots="right 40%"><p>中身</p></${TAG}>`);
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
    const el = mount(`<${TAG} rank="genin" spots="top 20%, left 60%" once><p>中身</p></${TAG}>`, 0);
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
    const el = mount(`<${TAG} rank="chunin" spots="top 20%, right 50%"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);
    vi.advanceTimersByTime(3200);
    expect(ninja(el).classList.contains("out")).toBe(false);
    vi.advanceTimersByTime(450 + 700);
    expect(ninja(el).closest(".hole")?.classList.contains("right")).toBe(true);
    expect(ninja(el).classList.contains("out")).toBe(true);
  });

  it("見つけると、少しして、次の忍者が来る。位は決め直す", () => {
    const el = mount(`<${TAG}><p>中身</p></${TAG}>`);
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

  it("変わり身の後、出直した忍者へ焦点を戻す。見つけた後は、包んだ中身の側へ渡す", () => {
    const el = mount(`<${TAG} rank="jonin"><p>中身</p></${TAG}>`, 0);
    vi.advanceTimersByTime(1000);
    ninja(el).focus();
    ninja(el).click();
    // ブラウザは、見えなくなった忍者から焦点を外す
    ninja(el).blur();
    expect(el.shadowRoot?.activeElement).toBeNull();
    vi.advanceTimersByTime(1200);
    expect(el.shadowRoot?.activeElement).toBe(ninja(el));

    el.random = () => 0.99;
    ninja(el).click();
    ninja(el).blur();
    vi.advanceTimersByTime(500);
    expect(ninja(el).hidden).toBe(true);
    expect(el.shadowRoot?.activeElement).toBe(el.shadowRoot?.querySelector(".body"));
  });

  it("自分から引っ込んだ時も、次に顔を出した時に、焦点を戻す", () => {
    const el = mount(`<${TAG} rank="chunin"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(1000);
    ninja(el).focus();
    vi.advanceTimersByTime(3200);
    expect(ninja(el).classList.contains("out")).toBe(false);
    // ブラウザは、見えなくなった忍者から焦点を外す
    ninja(el).blur();
    vi.advanceTimersByTime(1200);
    expect(ninja(el).classList.contains("out")).toBe(true);
    expect(el.shadowRoot?.activeElement).toBe(ninja(el));
  });

  it("利用者が他へ焦点を移していたら、奪い返さない", () => {
    document.body.innerHTML = `<${TAG} rank="jonin"><p>中身</p></${TAG}><button id="next">次</button>`;
    const el = document.body.firstElementChild as KakureNinja;
    const next = document.getElementById("next") as HTMLButtonElement;
    el.random = () => 0;
    vi.advanceTimersByTime(1000);
    ninja(el).focus();
    ninja(el).click();
    next.focus();
    vi.advanceTimersByTime(1200);
    expect(document.activeElement).toBe(next);

    ninja(el).focus();
    el.random = () => 0.99;
    ninja(el).click();
    next.focus();
    vi.advanceTimersByTime(500);
    expect(document.activeElement).toBe(next);
  });

  it("内部の変数を、包んだ中身へ伝わる所(host)に置かない", () => {
    const el = mount(`<${TAG} rank="genin"><p>中身</p><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(1000);
    ninja(el).click();
    expect(el.getAttribute("style") ?? "").not.toContain("--");

    const css = el.shadowRoot?.querySelector("style")?.textContent ?? "";
    // host そのものに当たる規則だけを見る(:host の後ろに、内側の要素が続く規則は除く)
    const hostRules = [...css.matchAll(/:host(?:\([^)]*\))?\s*\{([^}]*)\}/g)].map(
      (rule) => rule[1],
    );
    expect(hostRules.length).toBeGreaterThan(0);
    for (const body of hostRules) expect(body).not.toMatch(/(^|[\s;])--[\w-]+\s*:/);
  });

  it("包んだ中身は、焦点を渡された間だけ、焦点を受けられる", () => {
    const el = mount(`<${TAG} rank="genin"><p>中身</p><p>中身</p></${TAG}>`);
    const body = el.shadowRoot?.querySelector<HTMLElement>(".body") as HTMLElement;
    expect(body.hasAttribute("tabindex")).toBe(false);
    vi.advanceTimersByTime(1000);
    ninja(el).focus();
    ninja(el).click();
    ninja(el).blur();
    vi.advanceTimersByTime(500);
    expect(body.getAttribute("tabindex")).toBe("-1");
    body.blur();
    expect(body.hasAttribute("tabindex")).toBe(false);
  });

  it("繋がっていない時の reset は、何も始めない", () => {
    const el = mount(`<${TAG} rank="chunin"><p>中身</p></${TAG}>`);
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
    el.reset();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("odds が空なら既定の割合を使う。rank は大文字でも読む", () => {
    const blank = mount(`<${TAG} odds=""><p>中身</p></${TAG}>`);
    blank.reset();
    expect(blank.getAttribute("showing")).toBe("jonin");

    const upper = mount(`<${TAG} rank="Chunin"><p>中身</p></${TAG}>`, 0);
    expect(upper.getAttribute("showing")).toBe("chunin");
  });

  it("size を書くと、その大きさで出る", () => {
    const large = mount(`<${TAG} rank="genin" size="l"><p>中身</p><p>中身</p></${TAG}>`);
    expect(scale(large)).toBeCloseTo(60 / 46);
    const small = mount(`<${TAG} rank="genin" size="s"><p>中身</p><p>中身</p></${TAG}>`);
    expect(scale(small)).toBeCloseTo(30 / 46);
  });

  it("size を書かなければ、出る縁の長さに合わせて縮む", () => {
    const el = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><button>送信</button><p>中身</p></${TAG}>`,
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
    const el = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><p>札</p><p>中身</p></${TAG}>`,
    );
    sized(el, 120, 20);
    el.reset();
    expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);
    expect(scale(el)).toBe(1);

    const tiny = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><p>点</p><p>中身</p></${TAG}>`,
    );
    sized(tiny, 20, 20);
    tiny.reset();
    expect(ninja(tiny).closest(".hole")?.classList.contains("left")).toBe(true);
    expect(scale(tiny)).toBeCloseTo(30 / 46);
  });

  it("枠を、包んだ最初の要素の箱に重ねる", () => {
    const el = mount(`<${TAG} rank="genin"><p>中身</p></${TAG}>`);
    const target = el.firstElementChild as HTMLElement;
    Object.defineProperties(el, {
      clientWidth: { get: () => 300 },
      clientHeight: { get: () => 120 },
    });
    Object.defineProperties(target, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 200 },
      offsetHeight: { get: () => 80 },
      offsetLeft: { get: () => 16 },
      offsetTop: { get: () => 12 },
    });
    el.reset();
    const frame = el.shadowRoot?.querySelector<HTMLElement>(".frame");
    expect(frame).toBeTruthy();
    expect(placed(el)).toBe("12px 16px 200px 80px");
  });

  it("中身が無い間は出さない。中身が入ると、出る", async () => {
    const el = mount(`<${TAG} rank="genin"></${TAG}>`);
    const peek = vi.fn();
    el.addEventListener("peek", peek);
    vi.advanceTimersByTime(2000);
    expect(peek).not.toHaveBeenCalled();
    expect(ninja(el).hidden).toBe(true);

    el.innerHTML = "<p>中身</p>";
    await vi.advanceTimersByTimeAsync(1000);
    expect(peek).toHaveBeenCalledTimes(1);
  });

  it("出ている縁が短くなったら、収まる縁へ移る", () => {
    const el = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><button>送信</button></${TAG}>`,
    );
    let height = 36;
    const target = el.firstElementChild as HTMLElement;
    Object.defineProperties(target, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 120 },
      offsetHeight: { get: () => height },
      offsetLeft: { get: () => 0 },
      offsetTop: { get: () => 0 },
    });
    el.reset();
    vi.advanceTimersByTime(900);
    expect(ninja(el).closest(".hole")?.classList.contains("left")).toBe(true);

    height = 24;
    el.refit();
    vi.advanceTimersByTime(1200);
    expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);
    expect(ninja(el).classList.contains("out")).toBe(true);
    expect(scale(el)).toBe(1);
  });

  it("属性を同じ値で書き直しても、やり直さない。size を変えても、位は引き直さない", () => {
    const el = mount(`<${TAG} spots="top 50%"><p>中身</p></${TAG}>`);
    el.reset();
    expect(el.getAttribute("showing")).toBe("jonin");
    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);

    el.random = () => 0;
    el.setAttribute("spots", "top 50%");
    expect(ninja(el).classList.contains("out")).toBe(true);
    el.setAttribute("size", "l");
    expect(el.getAttribute("showing")).toBe("jonin");
    expect(scale(el)).toBeCloseTo(60 / 46);
  });

  it('once で終わった物は、付け直しても復活しない。once="false" は、書いていないのと同じ', () => {
    const el = mount(`<${TAG} rank="genin" once><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(900);
    ninja(el).click();
    vi.advanceTimersByTime(500);
    const parent = el.parentElement as HTMLElement;
    el.remove();
    parent.append(el);
    vi.advanceTimersByTime(5000);
    expect(ninja(el).hidden).toBe(true);
    expect(el.hasAttribute("found")).toBe(true);

    const again = mount(`<${TAG} rank="genin" once="false"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(900);
    ninja(again).click();
    vi.advanceTimersByTime(450 + 3200 + 900);
    expect(again.hasAttribute("found")).toBe(false);
    expect(ninja(again).classList.contains("out")).toBe(true);
  });

  it('place="inside" で、縁の内側に出す。切り替えても、やり直さない', () => {
    const el = mount(`<${TAG} rank="jonin" place="inside"><p>中身</p></${TAG}>`);
    const frame = el.shadowRoot?.querySelector(".frame");
    expect(frame?.classList.contains("inside")).toBe(true);
    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);

    el.setAttribute("place", "outside");
    expect(frame?.classList.contains("inside")).toBe(false);
    expect(ninja(el).classList.contains("out")).toBe(true);
    el.setAttribute("place", " Inside ");
    expect(frame?.classList.contains("inside")).toBe(true);
  });

  it("内側なら、中身が空でも出る。外側へ切り替えると、引っ込んで待つ", () => {
    const el = mount(`<${TAG} rank="genin" place="inside"></${TAG}>`);
    vi.advanceTimersByTime(900);
    expect(ninja(el).classList.contains("out")).toBe(true);

    el.removeAttribute("place");
    expect(ninja(el).classList.contains("out")).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(ninja(el).classList.contains("out")).toBe(false);

    el.setAttribute("place", "inside");
    vi.advanceTimersByTime(1200);
    expect(ninja(el).classList.contains("out")).toBe(true);
  });

  it("内側では、枠を、包んだ物の枠線の内側に合わせる。外側では、枠線の外側に合わせる", () => {
    const el = mount(
      `<${TAG} rank="genin" place="inside"><p style="border: 3px solid; border-radius: 10px">中身</p></${TAG}>`,
    );
    const target = el.firstElementChild as HTMLElement;
    Object.defineProperties(el, {
      clientWidth: { get: () => 300 },
      clientHeight: { get: () => 120 },
    });
    Object.defineProperties(target, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 200 },
      offsetHeight: { get: () => 80 },
      offsetLeft: { get: () => 16 },
      offsetTop: { get: () => 12 },
    });
    const frame = el.shadowRoot?.querySelector<HTMLElement>(".frame");
    el.refit();
    expect(placed(el)).toBe("15px 19px 194px 74px");
    expect(frame?.style.borderRadius).toBe("7px");

    el.setAttribute("place", "outside");
    expect(placed(el)).toBe("12px 16px 200px 80px");
    expect(frame?.style.borderRadius).toBe("");
  });

  it("変わり身の後は、逃げた場所とは違う所から出る。場所が 1 つなら、同じ縁の離れた位置に出る", () => {
    const el = mount(`<${TAG} rank="jonin" spots="top 50%"><p>中身</p></${TAG}>`, 0);
    const pos = () => ninja(el).closest<HTMLElement>(".hole")?.style.getPropertyValue("--pos");
    const smoke = () =>
      el.shadowRoot?.querySelector<HTMLElement>(".fx")?.style.getPropertyValue("--pos");
    vi.advanceTimersByTime(900);
    expect(pos()).toBe("50%");

    ninja(el).click();
    expect(smoke()).toBe("50%");
    vi.advanceTimersByTime(1200);
    expect(ninja(el).classList.contains("out")).toBe(true);
    expect(pos()).toBe("85%");

    ninja(el).click();
    expect(smoke()).toBe("85%");
    vi.advanceTimersByTime(1200);
    expect(pos()).toBe("50%");
  });

  it("他の縁が短くて飛ばされても、逃げた場所へは戻らない", () => {
    const el = mount(
      `<${TAG} rank="jonin" spots="top 50%, left 50%"><button>送信</button></${TAG}>`,
      0,
    );
    const target = el.firstElementChild as HTMLElement;
    Object.defineProperties(target, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 120 },
      offsetHeight: { get: () => 24 },
      offsetLeft: { get: () => 0 },
      offsetTop: { get: () => 0 },
    });
    el.reset();
    vi.advanceTimersByTime(900);
    ninja(el).click();
    vi.advanceTimersByTime(1200);
    const hole = ninja(el).closest<HTMLElement>(".hole");
    expect(hole?.classList.contains("top")).toBe(true);
    expect(hole?.style.getPropertyValue("--pos")).toBe("85%");
  });

  it("大きさを測れる画面では、包んだ物が見えない間は出さない。見えると、出る", () => {
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      get: () => 1024,
    });
    try {
      const el = mount(`<${TAG} rank="genin"><p>中身</p></${TAG}>`);
      let shown = false;
      const target = el.firstElementChild as HTMLElement;
      Object.defineProperties(target, {
        offsetParent: { get: () => (shown ? el : null) },
        offsetWidth: { get: () => (shown ? 200 : 0) },
        offsetHeight: { get: () => (shown ? 80 : 0) },
        offsetLeft: { get: () => 0 },
        offsetTop: { get: () => 0 },
      });
      el.reset();
      vi.advanceTimersByTime(2000);
      expect(ninja(el).classList.contains("out")).toBe(false);
      expect(ninja(el).hidden).toBe(true);

      shown = true;
      Object.defineProperties(el, {
        offsetWidth: { get: () => 200 },
        offsetHeight: { get: () => 80 },
      });
      el.refit();
      vi.advanceTimersByTime(1000);
      expect(ninja(el).classList.contains("out")).toBe(true);
    } finally {
      Reflect.deleteProperty(document.documentElement, "clientWidth");
    }
  });

  it("逃げ先が同じ場所なら、並びの先にある別の場所へ出る", () => {
    const el = mount(
      `<${TAG} rank="jonin" spots="top 50%, top 50%, right 30%"><p>中身</p></${TAG}>`,
      0,
    );
    vi.advanceTimersByTime(900);
    ninja(el).click();
    vi.advanceTimersByTime(1200);
    const hole = ninja(el).closest<HTMLElement>(".hole");
    expect(hole?.classList.contains("right")).toBe(true);
    expect(hole?.style.getPropertyValue("--pos")).toBe("30%");
  });

  it("顔を出す前に縁が短くなったら、出る時に、収まる縁へ決め直す", () => {
    const el = mount(
      `<${TAG} rank="genin" spots="left 50%, top 50%"><button>送信</button></${TAG}>`,
    );
    let height = 36;
    Object.defineProperties(el.firstElementChild as HTMLElement, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 120 },
      offsetHeight: { get: () => height },
      offsetLeft: { get: () => 0 },
      offsetTop: { get: () => 0 },
    });
    el.reset();
    vi.advanceTimersByTime(300);
    height = 24;
    vi.advanceTimersByTime(700);
    const hole = ninja(el).closest<HTMLElement>(".hole");
    expect(hole?.classList.contains("top")).toBe(true);
    expect(ninja(el).classList.contains("out")).toBe(true);
  });

  it("内側では、枠線を引いた長さで、縁に収まるかを決める", () => {
    const el = mount(
      `<${TAG} rank="genin" place="inside" spots="left 50%, top 50%"><button style="border: 2px solid">送信</button></${TAG}>`,
    );
    Object.defineProperties(el.firstElementChild as HTMLElement, {
      offsetParent: { get: () => el },
      offsetWidth: { get: () => 120 },
      offsetHeight: { get: () => 32 },
      offsetLeft: { get: () => 0 },
      offsetTop: { get: () => 0 },
    });
    el.reset();
    vi.advanceTimersByTime(900);
    expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);

    el.setAttribute("place", "outside");
    el.reset();
    vi.advanceTimersByTime(900);
    expect(ninja(el).closest(".hole")?.classList.contains("left")).toBe(true);
  });

  it("文字を出す側を、縁の上の位置で決める(内側で、箱からはみ出さないため)", () => {
    const fx = (el: HTMLElement) => el.shadowRoot?.querySelector<HTMLElement>(".fx");
    const far = mount(`<${TAG} rank="genin" spots="top 80%"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(900);
    ninja(far).click();
    expect(fx(far)?.dataset.side).toBe("end");

    const near = mount(`<${TAG} rank="genin" spots="top 20%"><p>中身</p></${TAG}>`);
    vi.advanceTimersByTime(900);
    ninja(near).click();
    expect(fx(near)?.dataset.side).toBe("start");
  });

  it("外側では、画面の端までの空きが足りない縁を飛ばす(横スクロールを増やさない)", () => {
    let viewport = 375;
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      get: () => viewport,
    });
    try {
      const el = mount(
        `<${TAG} rank="genin" spots="right 50%, left 50%, top 50%"><p>中身</p></${TAG}>`,
      );
      const box = { offsetWidth: { get: () => 343 }, offsetHeight: { get: () => 120 } };
      Object.defineProperties(el, box);
      Object.defineProperties(el.firstElementChild as HTMLElement, {
        ...box,
        offsetParent: { get: () => el },
        offsetLeft: { get: () => 0 },
        offsetTop: { get: () => 0 },
        getBoundingClientRect: {
          value: () => ({ left: 16, right: 359, top: 300, bottom: 420, width: 343, height: 120 }),
        },
      });
      el.reset();
      vi.advanceTimersByTime(900);
      expect(ninja(el).closest(".hole")?.classList.contains("top")).toBe(true);

      viewport = 1000;
      el.reset();
      vi.advanceTimersByTime(900);
      expect(ninja(el).closest(".hole")?.classList.contains("right")).toBe(true);

      viewport = 375;
      el.setAttribute("place", "inside");
      el.reset();
      vi.advanceTimersByTime(900);
      expect(ninja(el).closest(".hole")?.classList.contains("right")).toBe(true);
    } finally {
      Reflect.deleteProperty(document.documentElement, "clientWidth");
    }
  });

  it("どの縁にも出せない時は、書いた大きさのまま、今の縁に出す", () => {
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      get: () => 375,
    });
    try {
      const el = mount(`<${TAG} rank="genin" size="l" spots="right 50%"><p>中身</p></${TAG}>`);
      const box = { offsetWidth: { get: () => 343 }, offsetHeight: { get: () => 120 } };
      Object.defineProperties(el, box);
      Object.defineProperties(el.firstElementChild as HTMLElement, {
        ...box,
        offsetParent: { get: () => el },
        offsetLeft: { get: () => 0 },
        offsetTop: { get: () => 0 },
        getBoundingClientRect: {
          value: () => ({ left: 16, right: 359, top: 300, bottom: 420, width: 343, height: 120 }),
        },
      });
      el.reset();
      vi.advanceTimersByTime(900);
      expect(ninja(el).classList.contains("out")).toBe(true);
      expect(scale(el)).toBeCloseTo(60 / 46);
    } finally {
      Reflect.deleteProperty(document.documentElement, "clientWidth");
    }
  });
});

describe("awayFrom", () => {
  it("同じ縁の、離れた位置を返す", () => {
    expect(awayFrom("50%")).toBe("85%");
    expect(awayFrom("25%")).toBe("75%");
    expect(awayFrom("0%")).toBe("75%");
    expect(awayFrom("80%")).toBe("25%");
    expect(awayFrom("100%")).toBe("25%");
  });
});
