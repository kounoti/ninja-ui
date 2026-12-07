/**
 * 手裏剣の読み込み表示(仮の案)。
 *
 * 手裏剣が回り続ける。速く回るので、後ろに残像が 2 枚付いてくる。
 * 「動きを減らす」の時は回さず、ゆっくり明るさだけを変える。
 *
 * 中に `hidden` で出し入れする要素がある時は、それを包んで使う(mode: wrap)。
 * 元の表示は見えなくして、出ている間だけ手裏剣を回す。
 *
 * 見た目違い(variant 属性): juji(既定。十字手裏剣)、happo(八方手裏剣)。
 * 八方は、同じ刃を 45 度ずらして重ねて作る。
 */

const BLADE = "M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z";

const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    display: inline-block;
    inline-size: 3.5rem;
    block-size: 3.5rem;
    color: var(--ninja-ink, #17161c);
  }
  :host([hidden]), :host([idle]) { display: none; }
  ::slotted(*) { display: none !important; }

  svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; }
  g { transform-origin: 0 0; animation: spin 900ms linear infinite; }
  .ghost1 { opacity: 0.28; animation-delay: -70ms; }
  .ghost2 { opacity: 0.12; animation-delay: -140ms; }
  path { fill: currentColor; }
  /* 八方手裏剣の時だけ、45 度ずらした刃を足す。刃は少し細くする */
  .extra { display: none; rotate: 45deg; scale: 0.82; }
  :host([variant="happo"]) .extra { display: inline; }
  :host([variant="happo"]) g { animation-duration: 1200ms; }
  circle { fill: var(--ninja-paper, #f3ecdf); }

  @keyframes spin { to { rotate: 1turn; } }
  @keyframes breathe { 50% { opacity: 0.35; } }

  @media (prefers-reduced-motion: reduce) {
    g { animation: none; }
    .ghost1, .ghost2 { display: none; }
    svg { animation: breathe 1600ms ease-in-out infinite; }
  }
</style>
<svg viewBox="-26 -26 52 52" aria-hidden="true">
  <g class="ghost2"><path d="${BLADE}" /><path class="extra" d="${BLADE}" /></g>
  <g class="ghost1"><path d="${BLADE}" /><path class="extra" d="${BLADE}" /></g>
  <g><path d="${BLADE}" /><path class="extra" d="${BLADE}" /><circle r="3.5" /></g>
</svg>
<slot></slot>
`;

export default class LoaderShuriken extends HTMLElement {
  #watcher: MutationObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    root.querySelector("slot")?.addEventListener("slotchange", this.#setup);
  }

  disconnectedCallback(): void {
    this.#watcher?.disconnect();
  }

  /** 中に要素があれば、その出し入れに合わせて、自分も出たり消えたりする */
  #setup = (): void => {
    const given = this.firstElementChild as HTMLElement | null;
    if (this.#watcher || !given) return;
    const follow = (): void => {
      this.toggleAttribute("idle", given.hasAttribute("hidden"));
    };
    this.#watcher = new MutationObserver(follow);
    this.#watcher.observe(given, { attributes: true, attributeFilter: ["hidden"] });
    follow();
  };

  connectedCallback(): void {
    // 読み上げには「読み込み中」と伝える。絵そのものは読ませない
    if (!this.hasAttribute("role")) this.setAttribute("role", "status");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", "読み込み中");
  }
}
