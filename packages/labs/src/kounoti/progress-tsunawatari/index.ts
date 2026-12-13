/**
 * 綱渡りの進み表示(仮の案)。
 *
 * 綱の上を、忍者が城へ向かって歩く。腕を、足と逆の向きに振る。進んだ分だけ、綱が墨の色に変わる。
 * 城に着く(value が max に届く)と、忍者が城に飛び込み、旗が上がる。
 *
 * 属性: `value`(今の値。無ければ、中の文の数字を読む)、`max`(既定 100)。
 * 着いている間は `done` 属性が付き、着いた時に `arrive` イベントを 1 回出す。
 * 読み上げには progressbar として伝わる。名前が無ければ「進み具合」を付ける。
 *
 * 外から変えられる所:
 * - `--pace`(1 歩の時間。既定 420ms)、`--castle`(城の幅)
 * - `--ninja-ink`、`--ninja-paper`、`--ninja-vermilion`(色)
 * - part: `rope`、`walked`、`flag`、`castle`、`ninja`
 *
 * 「動きを減らす」の時は、走る動きを止めて、位置だけを変える。
 */

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: inline-block;
    inline-size: 14rem;
    max-inline-size: 100%;
    block-size: 3.25rem;
    vertical-align: middle;
    --p: 0;
    --pace: 420ms;
    --ink: var(--ninja-ink, #17161c);
    --paper: var(--ninja-paper, #f3ecdf);
    --accent: var(--ninja-vermilion, #c8452c);
    --castle: 2rem;
    /* 綱の長さ。城の土台に、少し潜り込ませる */
    --rope: calc(100% - var(--castle) + 4px);
  }
  :host([hidden]) { display: none; }

  /* 綱。城の手前まで張る */
  .rope, .walked {
    position: absolute;
    inset-inline-start: 0;
    inset-block-end: 6px;
    block-size: 5px;
    border-radius: 3px;
  }
  .rope {
    inline-size: var(--rope);
    background: repeating-linear-gradient(115deg, #c9ab7a 0 5px, #9a7d50 5px 8px);
    box-shadow: 0 0 0 1.5px var(--ink);
  }
  /* 墨の部分。着いた時に、綱の端まで届く */
  .walked {
    inline-size: calc(var(--p) * var(--rope));
    background: var(--ink);
    transition: inline-size 300ms linear;
  }
  /* 綱を結ぶ杭 */
  .stake {
    position: absolute;
    inset-inline-start: -2px;
    inset-block-end: 0;
    inline-size: 6px;
    block-size: 16px;
    border-radius: 2px 2px 0 0;
    background: var(--ink);
  }

  .castle {
    position: absolute;
    inset-inline-end: 0;
    inset-block-end: 0;
    inline-size: var(--castle);
    block-size: 2.25rem;
    background: var(--ink);
    clip-path: polygon(
      15% 100%, 15% 62%, 0 62%, 22% 44%, 30% 44%, 30% 24%, 14% 24%, 50% 2%,
      86% 24%, 70% 24%, 70% 44%, 78% 44%, 100% 62%, 85% 62%, 85% 100%
    );
  }
  .castle::after {
    content: "";
    position: absolute;
    inset-inline-start: 40%;
    inset-block-end: 0;
    inline-size: 20%;
    block-size: 22%;
    border-radius: 3px 3px 0 0;
    background: var(--paper);
  }
  /* 旗。着くまでは畳んである */
  .flag {
    position: absolute;
    inset-inline-end: calc(var(--castle) / 2 - 1px);
    inset-block-end: 2.2rem;
    inline-size: 2px;
    block-size: 0.9rem;
    background: var(--ink);
    transform-origin: 50% 100%;
    scale: 1 0;
    transition: scale 320ms cubic-bezier(0.3, 1.6, 0.5, 1) 180ms;
  }
  .flag::after {
    content: "";
    position: absolute;
    inset-inline-start: 2px;
    inset-block-start: 0;
    inline-size: 0.7rem;
    block-size: 0.5rem;
    background: var(--accent);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  :host([done]) .flag { scale: 1 1; }

  .ninja {
    position: absolute;
    inset-inline-start: calc(var(--p) * (100% - var(--castle)));
    inset-block-end: 10px;
    inline-size: 24px;
    block-size: 27px;
    margin-inline-start: -12px;
    transition:
      inset-inline-start 300ms linear,
      translate 260ms ease-in,
      opacity 200ms ease-in 120ms;
    animation: bob var(--pace) ease-in-out infinite;
  }
  :host([done]) .ninja {
    translate: 14px -16px;
    opacity: 0;
  }
  /* 少し前へ傾いて歩く。頭は、胴より前に出る */
  .head {
    position: absolute;
    inset-inline-start: 10px;
    inset-block-start: 0;
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    background: var(--ink);
  }
  /* 鉢巻 */
  .head::before {
    content: "";
    position: absolute;
    inset: 1.5px 0.5px auto 1px;
    block-size: 2px;
    border-radius: 1px;
    background: var(--accent);
  }
  .head::after {
    content: "";
    position: absolute;
    inset: 4.5px 1px auto 4px;
    block-size: 3px;
    border-radius: 2px;
    background: var(--paper);
  }
  .torso {
    position: absolute;
    inset-inline-start: 9px;
    inset-block-start: 10px;
    inline-size: 7px;
    block-size: 10px;
    border-radius: 3px;
    background: var(--ink);
    transform-origin: 50% 100%;
    rotate: 12deg;
  }
  /* 腕。肩から下げて、足と逆の向きに、前後へ振る */
  .arm {
    position: absolute;
    inset-inline-start: 13.3px;
    inset-block-start: 11.5px;
    inline-size: 2.6px;
    block-size: 10.5px;
    border-radius: 2px;
    background: var(--ink);
    transform-origin: 50% 1.3px;
    animation: swing var(--pace) ease-in-out infinite alternate-reverse;
  }
  .arm + .arm { animation-direction: alternate; }
  .leg {
    position: absolute;
    inset-inline-start: 11.5px;
    inset-block-start: 18px;
    inline-size: 3px;
    block-size: 9px;
    border-radius: 2px;
    background: var(--ink);
    transform-origin: 50% 0;
    animation: step var(--pace) ease-in-out infinite alternate;
  }
  .leg + .leg { animation-direction: alternate-reverse; }

  @keyframes bob { 50% { translate: 0 -2px; } }
  @keyframes swing { from { rotate: 52deg; } to { rotate: -52deg; } }
  @keyframes step { from { rotate: 42deg; } to { rotate: -42deg; } }

  @media (prefers-reduced-motion: reduce) {
    .ninja, .arm, .leg { animation: none; }
    .arm { rotate: -30deg; }
    .arm + .arm { rotate: 30deg; }
    .ninja, .walked, .flag { transition: none; }
    .leg { rotate: 18deg; }
    .leg + .leg { rotate: -18deg; }
  }
</style>
<span class="rope" part="rope" aria-hidden="true"></span>
<span class="walked" part="walked" aria-hidden="true"></span>
<span class="stake" aria-hidden="true"></span>
<span class="flag" part="flag" aria-hidden="true"></span>
<span class="castle" part="castle" aria-hidden="true"></span>
<span class="ninja" part="ninja" aria-hidden="true">
  <span class="torso"></span>
  <span class="arm"></span>
  <span class="arm"></span>
  <span class="head"></span>
  <span class="leg"></span>
  <span class="leg"></span>
</span>
`;

export default class ProgressTsunawatari extends HTMLElement {
  static observedAttributes = ["value", "max"];

  /** 中の文が後から入った時や、書き換わった時に、読み直す */
  #watch = new MutationObserver(() => this.#apply());
  /** 今の「着いた」を、もう知らせたか */
  #told = false;
  /** 知らせる前の、確かめ待ちか */
  #telling = false;

  constructor() {
    super();
    this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
  }

  connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "progressbar");
    if (!this.hasAttribute("aria-label") && !this.hasAttribute("aria-labelledby")) {
      this.setAttribute("aria-label", "進み具合");
    }
    this.#watch.observe(this, { childList: true, characterData: true, subtree: true });
    this.#apply();
  }

  disconnectedCallback(): void {
    this.#watch.disconnect();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#apply();
  }

  #apply(): void {
    const givenMax = Number(this.getAttribute("max"));
    const max = givenMax > 0 ? givenMax : 100;
    const given = this.getAttribute("value") ?? this.textContent?.match(/[\d.]+/)?.[0] ?? "0";
    const value = Math.min(max, Math.max(0, Number(given) || 0));
    this.setAttribute("aria-valuemin", "0");
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    this.style.setProperty("--p", String(value / max));
    const arrived = value >= max;
    this.toggleAttribute("done", arrived);
    if (!arrived) {
      this.#told = false;
      return;
    }
    if (this.#told || this.#telling) return;
    // value と max を続けて書き換える途中では、知らせない。書き換えが済んでから確かめる
    this.#telling = true;
    queueMicrotask(() => {
      this.#telling = false;
      if (this.#told || !this.isConnected || !this.hasAttribute("done")) return;
      this.#told = true;
      this.dispatchEvent(new CustomEvent("arrive", { bubbles: true }));
    });
  }
}
