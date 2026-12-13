import { beforeAll, describe, expect, it } from "vitest";
import ProgressTsunawatari from "./index";

const TAG = "test-progress-tsunawatari";

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
}

describe("progress-tsunawatari", () => {
  beforeAll(() => {
    if (!customElements.get(TAG)) customElements.define(TAG, ProgressTsunawatari);
  });

  it("進み具合を、読み上げと位置に映す", () => {
    const el = mount(`<${TAG} value="30" max="120"></${TAG}>`);
    expect(el.getAttribute("role")).toBe("progressbar");
    expect(el.getAttribute("aria-valuemax")).toBe("120");
    expect(el.getAttribute("aria-valuenow")).toBe("30");
    expect(el.style.getPropertyValue("--p")).toBe("0.25");
    expect(el.hasAttribute("done")).toBe(false);
  });

  it("value が無い時は、中の文の数字を読む。後から入った文も読む", async () => {
    const el = mount(`<${TAG}></${TAG}>`);
    el.textContent = "60%";
    await Promise.resolve();
    expect(el.getAttribute("aria-valuenow")).toBe("60");
    el.textContent = "75%";
    await Promise.resolve();
    expect(el.getAttribute("aria-valuenow")).toBe("75");
    expect(el.textContent).toBe("75%");
  });

  it("範囲の外の値と、正しくない max を丸める", () => {
    const over = mount(`<${TAG} value="500" max="0"></${TAG}>`);
    expect(over.getAttribute("aria-valuemax")).toBe("100");
    expect(over.getAttribute("aria-valuenow")).toBe("100");
    const under = mount(`<${TAG} value="-5"></${TAG}>`);
    expect(under.getAttribute("aria-valuenow")).toBe("0");
  });

  it("名前が無ければ付け、有れば変えない", () => {
    expect(mount(`<${TAG}></${TAG}>`).getAttribute("aria-label")).toBe("進み具合");
    expect(mount(`<${TAG} aria-label="読み込み"></${TAG}>`).getAttribute("aria-label")).toBe(
      "読み込み",
    );
  });

  it("着いた時に 1 回だけ知らせ、戻ると次も知らせる", async () => {
    const el = mount(`<${TAG} value="90"></${TAG}>`);
    let arrived = 0;
    el.addEventListener("arrive", () => {
      arrived += 1;
    });
    el.setAttribute("value", "100");
    expect(el.hasAttribute("done")).toBe(true);
    el.setAttribute("value", "100");
    el.setAttribute("max", "100");
    await Promise.resolve();
    expect(arrived).toBe(1);
    el.setAttribute("value", "0");
    expect(el.hasAttribute("done")).toBe(false);
    el.setAttribute("value", "100");
    await Promise.resolve();
    expect(arrived).toBe(2);
  });

  it("value と max を続けて書き換える途中で、着いた事にしない", async () => {
    const el = mount(`<${TAG} value="10"></${TAG}>`);
    let arrived = 0;
    el.addEventListener("arrive", () => {
      arrived += 1;
    });
    el.setAttribute("value", "150");
    el.setAttribute("max", "300");
    await Promise.resolve();
    expect(arrived).toBe(0);
    expect(el.hasAttribute("done")).toBe(false);
  });
});
