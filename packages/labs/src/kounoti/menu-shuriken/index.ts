import { animateSafe, DURATION, EASE } from "@ninja-ui/core/shared/motion";
import { css, html, LitElement, svg } from "lit";

/**
 * 手裏剣のメニュー(手本の案)。
 *
 * - 幅が狭い時: 手裏剣を押すと回り、項目が順に現れる
 * - 幅が広い時: 項目が横に並び、重ねた項目に小さな手裏剣が刺さる
 *
 * 中に書かれたリンク(a 要素)を読み取って、自分で描き直す。
 * 元のリンクはページの HTML に残るので、スクリプトが動かなくても読める。
 */

interface Item {
  href: string;
  label: string;
}

// 四方手裏剣。中心に穴を開ける
const blade = svg`<path fill-rule="evenodd" d="M0-46 9-9 46 0 9 9 0 46-9 9-46 0-9-9Z M0-6a6 6 0 1 0 0 12 6 6 0 1 0 0-12Z"/>`;

export default class MenuShuriken extends LitElement {
  static override properties = {
    open: { type: Boolean, reflect: true },
    label: { type: String },
    items: { state: true },
  };

  declare open: boolean;
  declare label: string;
  declare items: Item[];

  /** 手裏剣が今どれだけ回っているか(回転数) */
  #turn = 0;

  constructor() {
    super();
    this.open = false;
    this.label = "メニュー";
    this.items = [];
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.items = Array.from(this.querySelectorAll("a")).map((a) => ({
      href: a.getAttribute("href") ?? "#",
      label: a.textContent?.trim() ?? "",
    }));
    document.addEventListener("pointerdown", this.#onOutside);
    this.addEventListener("keydown", this.#onKeydown);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("pointerdown", this.#onOutside);
    this.removeEventListener("keydown", this.#onKeydown);
  }

  #onOutside = (event: Event): void => {
    if (this.open && !event.composedPath().includes(this)) this.#set(false);
  };

  #onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !this.open) return;
    this.#set(false);
    this.renderRoot.querySelector<HTMLButtonElement>(".blade")?.focus();
  };

  #set(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.#spin(open ? 0.625 : -0.625);
  }

  /** 手裏剣を回す。開くと 225 度進み、刃が斜めになって「閉じる」の印になる */
  #spin(delta: number): void {
    const el = this.renderRoot.querySelector<SVGElement>(".shuriken");
    if (!el) return;
    const from = this.#turn;
    this.#turn += delta;
    el.style.rotate = `${this.#turn}turn`;
    animateSafe(el, [{ rotate: `${from}turn` }, { rotate: `${this.#turn}turn` }], {
      duration: DURATION.travel,
      easing: EASE.spring,
    });
  }

  override render() {
    return html`
      <nav aria-label=${this.label}>
        <button
          class="blade"
          type="button"
          aria-expanded=${this.open ? "true" : "false"}
          aria-controls="links"
          @click=${() => this.#set(!this.open)}
        >
          <svg class="shuriken" viewBox="-50 -50 100 100" aria-hidden="true">
            ${blade}
          </svg>
          <span class="sr-only">${this.label}</span>
        </button>
        <ul id="links" class="links">
          ${this.items.map(
            (item, i) => html`
              <li style="--i:${i}">
                <a href=${item.href} @click=${() => this.#set(false)}>
                  ${item.label}
                </a>
              </li>
            `,
          )}
        </ul>
      </nav>
    `;
  }

  static override styles = css`
    :host {
      display: block;
      position: relative;
      color: inherit;
      --ink: var(--ninja-ink, #17161c);
      --paper: var(--ninja-paper, #f3ecdf);
      --accent: var(--ninja-vermilion, #c8452c);
    }

    nav {
      display: flex;
      justify-content: flex-end;
    }

    .blade {
      all: unset;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      inline-size: 44px;
      block-size: 44px;
      border-radius: 50%;
      color: var(--ink);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }

    .blade:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .shuriken {
      inline-size: 30px;
      block-size: 30px;
      fill: currentColor;
      transition: scale 90ms ease-out;
    }

    /* 押している間、指の下で少し縮む */
    .blade:active .shuriken {
      scale: 0.8;
    }

    .links {
      position: absolute;
      inset-block-start: calc(100% + 8px);
      inset-inline-end: 0;
      z-index: 10;
      inline-size: min(78vw, 300px);
      margin: 0;
      padding: 8px;
      list-style: none;
      border-radius: 4px;
      background: var(--ink);
      color: var(--paper);
      box-shadow: 0 12px 32px rgb(0 0 0 / 0.28);
      visibility: hidden;
      opacity: 0;
      translate: 0 -8px;
      transition:
        opacity 160ms,
        translate 220ms cubic-bezier(0.22, 1, 0.36, 1),
        visibility 0s 220ms;
    }

    :host([open]) .links {
      visibility: visible;
      opacity: 1;
      translate: 0 0;
      transition-delay: 0s;
    }

    .links li {
      opacity: 0;
      translate: 16px 0;
    }

    /* 項目が、手裏剣の回転に続いて順に現れる */
    :host([open]) .links li {
      opacity: 1;
      translate: 0 0;
      transition:
        opacity 200ms,
        translate 320ms cubic-bezier(0.2, 1.6, 0.35, 1);
      transition-delay: calc(var(--i) * 40ms + 80ms);
    }

    .links a {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 2px;
      color: inherit;
      font-weight: 600;
      text-decoration: none;
    }

    /* 重ねた項目に、小さな手裏剣が刺さる */
    .links a::before {
      content: "";
      flex: none;
      inline-size: 14px;
      block-size: 14px;
      background: var(--accent);
      clip-path: polygon(
        50% 0,
        60% 40%,
        100% 50%,
        60% 60%,
        50% 100%,
        40% 60%,
        0 50%,
        40% 40%
      );
      scale: 0;
      rotate: -180deg;
      transition:
        scale 200ms,
        rotate 400ms cubic-bezier(0.2, 1.6, 0.35, 1);
    }

    .links a:hover::before,
    .links a:focus-visible::before {
      scale: 1;
      rotate: 0deg;
    }

    .links a:hover,
    .links a:focus-visible {
      outline: none;
      background: rgb(255 255 255 / 0.08);
    }

    /* 幅が広い時は、項目を横に並べる */
    @media (min-width: 720px) {
      .blade {
        display: none;
      }

      .links {
        position: static;
        display: flex;
        gap: 4px;
        inline-size: auto;
        padding: 0;
        background: none;
        color: inherit;
        box-shadow: none;
        visibility: visible;
        opacity: 1;
        translate: none;
      }

      .links li,
      :host([open]) .links li {
        opacity: 1;
        translate: none;
      }

      .links a {
        gap: 6px;
        padding: 8px 10px;
      }

      .links a:hover,
      .links a:focus-visible {
        background: none;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .shuriken,
      .links,
      .links li,
      .links a::before {
        transition: none !important;
      }
    }

    .sr-only {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;
}
