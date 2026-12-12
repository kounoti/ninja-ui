/**
 * アバターの試作「avatar-name-shuriken」。
 *
 * 写真がなければ、name から色と形を決めた手裏剣を描きます。
 * タグ名はフォルダから自動で決まります(labs-kimatata-avatar-name-shuriken)。
 */

const PALETTE = [
  { id: "vermilion", background: "#7b211d", blade: "#fff1d2" },
  { id: "indigo", background: "#243b64", blade: "#ffe08a" },
  { id: "pine", background: "#205443", blade: "#f4f0dc" },
  { id: "plum", background: "#56335f", blade: "#ffe6c7" },
  { id: "charcoal", background: "#343536", blade: "#f4c95d" },
] as const;

const SHAPES = [
  { id: "four-point", points: 4, innerRadius: 16, rotation: -Math.PI / 2 },
  { id: "eight-point", points: 8, innerRadius: 30, rotation: -Math.PI / 2 },
  {
    id: "special-six-point",
    points: 6,
    innerRadius: 22,
    rotation: -Math.PI / 2 + Math.PI / 12,
  },
] as const;
type ShurikenShape = (typeof SHAPES)[number];

const DEFAULT_NAME = "avatar-default";
const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-flex;
    max-inline-size: 100%;
    vertical-align: middle;
  }
  :host([hidden]) { display: none; }
  .frame {
    position: relative;
    display: grid;
    inline-size: var(--avatar-size, 56px);
    max-inline-size: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    place-items: center;
    border-radius: 50%;
    background: var(--avatar-background, #7b211d);
    color: var(--avatar-blade, #fff1d2);
    isolation: isolate;
  }
  .shuriken, .photo {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }
  .shuriken { fill: currentColor; }
  .photo {
    position: absolute;
    inset: 0;
    object-fit: cover;
  }
  .photo[hidden], .shuriken[hidden] { display: none; }
  slot { display: none; }
</style>
<span class="frame" part="frame">
  <svg class="shuriken" part="shuriken" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path class="blade" fill-rule="evenodd"></path>
  </svg>
  <img class="photo" part="photo" alt="" hidden />
</span>
<slot></slot>
`;

export interface AvatarAppearance {
  shape: (typeof SHAPES)[number]["id"];
  color: (typeof PALETTE)[number]["id"];
  background: string;
  blade: string;
}

/** Stable, non-cryptographic identity mapping. This is visual decoration, not a unique ID. */
export function deriveAppearance(name: string): AvatarAppearance {
  const normalized = name.trim().normalize("NFC") || DEFAULT_NAME;
  const hash = hashString(normalized);
  const shapeHash = mix(hash ^ 0x9e3779b9);
  const colorHash = mix(hash ^ 0x85ebca6b);
  const shape = SHAPES[shapeHash % SHAPES.length] ?? SHAPES[0];
  const palette = PALETTE[colorHash % PALETTE.length] ?? PALETTE[0];

  return {
    shape: shape.id,
    color: palette.id,
    background: palette.background,
    blade: palette.blade,
  };
}

function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mix(value: number): number {
  let hash = value;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function avatarSize(value: string | null): number {
  const size = Number(value ?? 56);
  if (!Number.isFinite(size)) return 56;
  return Math.min(160, Math.max(16, size));
}

function shurikenPath(shape: ShurikenShape): string {
  const coordinates: string[] = [];
  const step = Math.PI / shape.points;
  for (let index = 0; index < shape.points * 2; index += 1) {
    const radius = index % 2 === 0 ? 46 : shape.innerRadius;
    const angle = shape.rotation + index * step;
    const x = (50 + Math.cos(angle) * radius).toFixed(2);
    const y = (50 + Math.sin(angle) * radius).toFixed(2);
    coordinates.push(`${index === 0 ? "M" : "L"}${x} ${y}`);
  }
  return `${coordinates.join(" ")} Z M 50 43 A 7 7 0 1 0 50 57 A 7 7 0 1 0 50 43 Z`;
}

export default class AvatarNameShuriken extends HTMLElement {
  static observedAttributes = ["src", "name", "size"];

  #frame: HTMLElement;
  #photo: HTMLImageElement;
  #shuriken: SVGElement;
  #blade: SVGPathElement;
  #slot: HTMLSlotElement;
  #requestedSrc: string | null = null;
  #managedLabel: string | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#frame = root.querySelector(".frame") as HTMLElement;
    this.#photo = root.querySelector(".photo") as HTMLImageElement;
    this.#shuriken = root.querySelector(".shuriken") as SVGElement;
    this.#blade = root.querySelector(".blade") as SVGPathElement;
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#photo.addEventListener("load", this.#onPhotoLoad);
    this.#photo.addEventListener("error", this.#onPhotoError);
    this.#slot.addEventListener("slotchange", this.#apply);
  }

  connectedCallback(): void {
    this.#apply();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#apply();
  }

  #onPhotoLoad = (): void => {
    this.#photo.hidden = false;
    this.#shuriken.setAttribute("hidden", "");
  };

  #onPhotoError = (): void => {
    this.#photo.hidden = true;
    this.#shuriken.removeAttribute("hidden");
  };

  #apply = (): void => {
    const source = this.hasAttribute("name")
      ? (this.getAttribute("name") ?? "")
      : (this.textContent ?? "");
    const name = source.trim();
    const appearance = deriveAppearance(name);
    const matchedShape = SHAPES.find((candidate) => candidate.id === appearance.shape);
    const shape = matchedShape ?? SHAPES[0];

    if (!this.hasAttribute("role")) this.setAttribute("role", "img");
    const nextLabel = name || "アバター";
    const currentLabel = this.getAttribute("aria-label");
    if (!currentLabel || currentLabel === this.#managedLabel) {
      this.setAttribute("aria-label", nextLabel);
      this.#managedLabel = nextLabel;
    }

    const size = avatarSize(this.getAttribute("size"));
    this.#frame.style.setProperty("--avatar-size", `${size}px`);
    this.#frame.style.setProperty("--avatar-background", appearance.background);
    this.#frame.style.setProperty("--avatar-blade", appearance.blade);
    this.#frame.dataset.shape = appearance.shape;
    this.#frame.dataset.color = appearance.color;
    const path = shurikenPath(shape);
    this.#blade.setAttribute("d", path);

    const nextSource = this.getAttribute("src")?.trim() || null;
    if (nextSource !== this.#requestedSrc) {
      this.#requestedSrc = nextSource;
      if (nextSource) {
        this.#photo.hidden = true;
        this.#shuriken.removeAttribute("hidden");
        this.#photo.src = nextSource;
      } else {
        this.#photo.removeAttribute("src");
        this.#photo.hidden = true;
        this.#shuriken.removeAttribute("hidden");
      }
    }
  };
}
