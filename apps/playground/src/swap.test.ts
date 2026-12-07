import { beforeEach, describe, expect, it } from "vitest";
import { applySwap, SWAPPED_ATTR } from "./swap";

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("applySwap: replace", () => {
  it("元の要素を置き換え、中身を引き継ぐ", () => {
    document.body.innerHTML = `<form><button class="send" type="submit">送信する</button></form>`;

    const count = applySwap(document, {
      selector: "button.send",
      tag: "labs-x-button",
      mode: "replace",
    });

    expect(count).toBe(1);
    expect(document.querySelector("button.send")).toBeNull();
    const next = document.querySelector("labs-x-button");
    expect(next?.textContent).toBe("送信する");
    expect(next?.parentElement?.tagName).toBe("FORM");
  });

  it("属性は引き継ぐが、見た目の指定(class / style)は持ち込まない", () => {
    document.body.innerHTML = `<button class="send" style="color:red" type="submit" data-id="7" aria-label="送る">x</button>`;

    applySwap(document, {
      selector: ".send",
      tag: "labs-x-button",
      mode: "replace",
    });

    const next = document.querySelector("labs-x-button");
    expect(next?.getAttribute("type")).toBe("submit");
    expect(next?.getAttribute("data-id")).toBe("7");
    expect(next?.getAttribute("aria-label")).toBe("送る");
    expect(next?.hasAttribute("class")).toBe(false);
    expect(next?.hasAttribute("style")).toBe(false);
  });

  it("中の要素は作り直さず、同じノードを移す(付いていた処理が消えない)", () => {
    document.body.innerHTML = `<nav class="site-nav"><ul><li><a href="#a">A</a></li></ul></nav>`;
    const link = document.querySelector("a");

    applySwap(document, {
      selector: "nav.site-nav",
      tag: "labs-x-menu",
      mode: "replace",
    });

    expect(document.querySelector("labs-x-menu a")).toBe(link);
  });
});

describe("applySwap: wrap", () => {
  it("元の要素を残したまま、外側を包む", () => {
    document.body.innerHTML = `<p><a class="cta" href="#access">アクセスを見る</a></p>`;
    const link = document.querySelector("a.cta");

    applySwap(document, { selector: "a.cta", tag: "labs-x-link", mode: "wrap" });

    const wrapper = document.querySelector("labs-x-link");
    expect(wrapper?.firstElementChild).toBe(link);
    expect(link?.getAttribute("href")).toBe("#access");
    expect(link?.classList.contains("cta")).toBe(true);
    expect(wrapper?.parentElement?.tagName).toBe("P");
  });
});

describe("applySwap: 共通", () => {
  it("当てはまる要素が複数あれば、すべて載せ替える", () => {
    document.body.innerHTML = `<button class="b">1</button><button class="b">2</button>`;

    const count = applySwap(document, {
      selector: ".b",
      tag: "labs-x-button",
      mode: "replace",
    });

    expect(count).toBe(2);
    expect(document.querySelectorAll("labs-x-button")).toHaveLength(2);
  });

  it("当てはまる要素が無ければ、何も変えずに 0 を返す", () => {
    document.body.innerHTML = `<p>そのまま</p>`;

    const count = applySwap(document, {
      selector: ".nothing",
      tag: "labs-x-button",
      mode: "replace",
    });

    expect(count).toBe(0);
    expect(document.body.innerHTML).toBe("<p>そのまま</p>");
  });

  it("載せ替えた要素に、どのセレクタから来たかの印を付ける", () => {
    document.body.innerHTML = `<button class="send">x</button>`;

    applySwap(document, {
      selector: "button.send",
      tag: "labs-x-button",
      mode: "replace",
    });

    expect(document.querySelector("labs-x-button")?.getAttribute(SWAPPED_ATTR)).toBe("button.send");
  });

  it("入れ子で当てはまる時は、外側も内側も 1 回ずつ載せ替え、入れ子の形を保つ", () => {
    document.body.innerHTML = `<div class="t"><div class="t">内</div></div>`;

    const count = applySwap(document, {
      selector: ".t",
      tag: "labs-x-box",
      mode: "replace",
    });

    expect(count).toBe(2);
    expect(document.querySelector(".t")).toBeNull();
    const outer = document.body.firstElementChild;
    expect(outer?.tagName).toBe("LABS-X-BOX");
    expect(outer?.firstElementChild?.tagName).toBe("LABS-X-BOX");
    expect(outer?.textContent).toBe("内");
  });
});

describe("applySwap: 見た目(variant)", () => {
  it("指定された見た目を、載せ替えた要素の variant 属性に付ける", () => {
    document.body.innerHTML = `<button class="send">x</button>`;
    applySwap(document, {
      selector: ".send",
      tag: "labs-x-button",
      mode: "replace",
      variant: "carved",
    });
    expect(document.querySelector("labs-x-button")?.getAttribute("variant")).toBe("carved");
  });

  it("包む時は、外側の要素に付ける。元の要素は触らない", () => {
    document.body.innerHTML = `<p class="toast" variant="old">x</p>`;
    applySwap(document, { selector: ".toast", tag: "labs-x-toast", mode: "wrap", variant: "b" });
    expect(document.querySelector("labs-x-toast")?.getAttribute("variant")).toBe("b");
    expect(document.querySelector(".toast")?.getAttribute("variant")).toBe("old");
  });

  it("元の要素に variant があっても、選んだ見た目が勝つ", () => {
    document.body.innerHTML = `<button class="send" variant="old">x</button>`;
    applySwap(document, { selector: ".send", tag: "labs-x-button", mode: "replace", variant: "b" });
    expect(document.querySelector("labs-x-button")?.getAttribute("variant")).toBe("b");
  });

  it("見た目の指定が無ければ、variant 属性を足さない", () => {
    document.body.innerHTML = `<button class="send">x</button>`;
    applySwap(document, { selector: ".send", tag: "labs-x-button", mode: "replace" });
    expect(document.querySelector("labs-x-button")?.hasAttribute("variant")).toBe(false);
  });
});
