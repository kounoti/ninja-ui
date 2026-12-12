import { afterEach, beforeAll, describe, expect, it } from "vitest";
import AvatarNameShuriken, { deriveAppearance } from "./index";

const tagName = "labs-kimatata-avatar-name-shuriken-test";

beforeAll(() => {
  if (customElements.get(tagName)) return;
  customElements.define(tagName, AvatarNameShuriken);
});

afterEach(() => {
  document.body.replaceChildren();
});

function makeAvatar(attributes: Record<string, string> = {}): HTMLElement {
  const avatar = document.createElement(tagName);
  for (const [name, value] of Object.entries(attributes)) {
    avatar.setAttribute(name, value);
  }
  return avatar;
}

describe("deriveAppearance", () => {
  it("returns the same appearance for the same normalized name", () => {
    const padded = deriveAppearance("  佐藤 花子 ");
    const normalized = deriveAppearance("佐藤 花子");
    expect(padded).toEqual(normalized);
    const decomposed = deriveAppearance(" e\u0301 ");
    const composed = deriveAppearance("é");
    expect(decomposed).toEqual(composed);
  });

  it("uses one stable default for missing names", () => {
    expect(deriveAppearance("")).toEqual(deriveAppearance("   "));
  });

  it("only selects predefined shuriken shapes and color pairs for Unicode names", () => {
    const names = ["忍者", "さくら", "山田太郎", "🌸🥷", "A very long display name"];
    const appearances = names.map(deriveAppearance);
    const allowedShapes = ["four-point", "eight-point", "special-six-point"];
    const allowedColors = ["vermilion", "indigo", "pine", "plum", "charcoal"];

    for (const appearance of appearances) {
      expect(allowedShapes).toContain(appearance.shape);
      expect(allowedColors).toContain(appearance.color);
      expect(appearance.background).toMatch(/^#[0-9a-f]{6}$/i);
      expect(appearance.blade).toMatch(/^#[0-9a-f]{6}$/i);
    }
    const shapes = new Set(appearances.map(({ shape }) => shape));
    const colors = new Set(appearances.map(({ color }) => color));
    expect(shapes.size).toBeGreaterThan(1);
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe("AvatarNameShuriken", () => {
  it("uses the name as its accessible label and draws its deterministic shuriken", () => {
    const avatar = makeAvatar({ name: "忍者", size: "64" });
    document.body.append(avatar);

    const frame = avatar.shadowRoot?.querySelector<HTMLElement>(".frame");
    const blade = avatar.shadowRoot?.querySelector<SVGPathElement>(".blade");
    const svg = avatar.shadowRoot?.querySelector("svg");

    expect(avatar.getAttribute("role")).toBe("img");
    expect(avatar.getAttribute("aria-label")).toBe("忍者");
    expect(frame?.dataset.shape).toBe(deriveAppearance("忍者").shape);
    expect(frame?.dataset.color).toBe(deriveAppearance("忍者").color);
    expect(frame?.style.getPropertyValue("--avatar-size")).toBe("64px");
    expect(blade?.getAttribute("d")).toContain("M");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });

  it("uses slotted text as the name when the name attribute is absent", () => {
    const avatar = makeAvatar();
    avatar.textContent = "里の案内人";
    document.body.append(avatar);

    expect(avatar.getAttribute("aria-label")).toBe("里の案内人");
    const frame = avatar.shadowRoot?.querySelector(".frame");
    const expectedColor = deriveAppearance("里の案内人").color;
    expect(frame?.getAttribute("data-color")).toBe(expectedColor);
  });

  it("updates its accessible name and appearance when the name changes", () => {
    const avatar = makeAvatar({ name: "花子" });
    document.body.append(avatar);
    avatar.setAttribute("name", "太郎");

    expect(avatar.getAttribute("aria-label")).toBe("太郎");
    const frame = avatar.shadowRoot?.querySelector(".frame");
    const expectedShape = deriveAppearance("太郎").shape;
    expect(frame?.getAttribute("data-shape")).toBe(expectedShape);
  });

  it("shows a successfully loaded photo instead of the fallback", () => {
    const avatar = makeAvatar({ name: "山田", src: "/avatar.png" });
    document.body.append(avatar);
    const photo = avatar.shadowRoot?.querySelector<HTMLImageElement>(".photo");
    const shuriken = avatar.shadowRoot?.querySelector<SVGElement>(".shuriken");

    expect(photo?.alt).toBe("");
    expect(photo?.hidden).toBe(true);
    photo?.dispatchEvent(new Event("load"));

    expect(photo?.hidden).toBe(false);
    expect(shuriken?.hasAttribute("hidden")).toBe(true);
  });

  it("falls back to the name-derived shuriken when the photo fails", () => {
    const avatar = makeAvatar({ name: "山田", src: "/missing.png" });
    document.body.append(avatar);
    const photo = avatar.shadowRoot?.querySelector<HTMLImageElement>(".photo");
    const shuriken = avatar.shadowRoot?.querySelector<SVGElement>(".shuriken");

    photo?.dispatchEvent(new Event("error"));

    expect(photo?.hidden).toBe(true);
    expect(shuriken?.hasAttribute("hidden")).toBe(false);
    expect(avatar.getAttribute("aria-label")).toBe("山田");
  });

  it("clamps the requested size and treats names as text", () => {
    const name = '<img src=x onerror="alert(1)">';
    const avatar = makeAvatar({ name, size: "900" });
    document.body.append(avatar);

    expect(avatar.getAttribute("aria-label")).toBe(name);
    expect(avatar.shadowRoot?.querySelector("img[src=x]")).toBeNull();
    const frame = avatar.shadowRoot?.querySelector<HTMLElement>(".frame");
    const size = frame?.style.getPropertyValue("--avatar-size");
    expect(size).toBe("160px");
  });
});
