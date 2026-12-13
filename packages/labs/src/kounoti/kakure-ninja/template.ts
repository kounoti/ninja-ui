/**
 * 隠れ忍者の、絵と配置(Shadow DOM の中身)。動きは index.ts にある。
 * 絵は m(46px)で描いてあり、index.ts が置く --k で拡大・縮小する。
 */
export const template = document.createElement("template");
template.innerHTML = `
<style>
  :host {
    position: relative;
    display: block;
  }
  :host([hidden]) { display: none; }
  .body:focus { outline: none; }

  /*
   * 枠。包んだ最初の要素の箱に重ねる(大きさは script が合わせる)。忍者も煙も、この縁を基準に置く。
   * 内部の値は、包んだ中身へ伝わらないよう、ここに置く。向きは、ページの書字方向に左右されない。
   */
  .frame {
    --size: 46px;
    --pos: 50%;
    --peek: var(--ninja-peek, 26px);
    --accent: var(--ninja-vermilion, #c8452c);
    --dark: var(--ninja-ink, #17100a);
    --paper: var(--ninja-paper, #f3ecdf);
    position: absolute;
    inset: 0;
    direction: ltr;
    writing-mode: horizontal-tb;
    pointer-events: none;
  }
  /*
   * 穴。縁の外側だけに開く、忍者の通り道。縁の線で切るので、隠れた忍者は見えず、押せない。
   * 幅は、頭の左右に、鉢巻のたれと刀の分を足す。深さは、出る長さに、刀の柄の分を足す。
   * 忍者の絵は m(46px)で描いてあり、--k 倍して使う。長さは、どれも --k に比例する。
   */
  .hole, .fx {
    --k: 1;
    --s: calc(var(--size) * var(--k));
    --pad: calc(20px * var(--k));
    --out: calc(var(--peek) * var(--k));
  }
  .hole {
    --along: clamp(calc(-1 * var(--pad)), calc(var(--pos) - var(--s) / 2 - var(--pad)), calc(100% - var(--s) - var(--pad)));
    --deep: calc(var(--out) + 22px * var(--k));
    --turn: 0deg;
    position: absolute;
    overflow: hidden;
  }
  .hole.top, .hole.bottom { left: var(--along); width: calc(var(--s) + 2 * var(--pad)); height: var(--deep); }
  .hole.left, .hole.right { top: var(--along); height: calc(var(--s) + 2 * var(--pad)); width: var(--deep); }
  .hole.top { bottom: 100%; }
  .hole.bottom { top: 100%; --turn: 180deg; }
  .hole.left { right: 100%; }
  .hole.right { left: 100%; }
  /*
   * 左右の縁では、覗いている方向を向かせる。絵は、左を向いた顔(目と額当てが左寄り、
   * 刀の柄が左の肩の上、鉢巻の結び目が右 = 頭の後ろ)なので、右の半分が見える時だけ、左右を反転する。
   * 外側では縁と同じ側の半分が、内側では縁と逆の側の半分が見える。
   * どの位も同じ決まりなので、結び目はいつも壁の側、刀の柄はいつも向いている側に来る。
   * 目は、少し外へ寄せて、両目が壁で欠けないようにする。
   */
  .hole.right, .inside .hole.left { --flip: -1; }
  .inside .hole.right { --flip: 1; }
  .hole.left, .hole.right { --look: -3px; }
  /* 内側に出す時は、穴を縁の内側に開く。箱の外へは、何も出さない */
  /* 内側では、忍者が中身の手前に出る。重なりの順は、--ninja-layer で変えられる */
  .frame.inside { overflow: hidden; z-index: var(--ninja-layer, 1); }
  .inside .hole.top { bottom: auto; top: 0; --turn: 180deg; }
  .inside .hole.bottom { top: auto; bottom: 0; --turn: 0deg; }
  .inside .hole.left { right: auto; left: 0; }
  .inside .hole.right { left: auto; right: 0; }

  /* 忍者の居場所。穴の奥(縁の内側)に隠れていて、縁の外へ滑り出る。隠れる時は、刀の柄の分まで奥へ引く */
  .seat {
    position: absolute;
    inline-size: var(--s);
    block-size: var(--s);
    transition: translate 0.45s cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .top .seat { left: var(--pad); bottom: 0; translate: 0 calc(var(--s) + var(--pad)); }
  .bottom .seat { left: var(--pad); top: 0; translate: 0 calc(-1 * var(--s) - var(--pad)); }
  .left .seat { top: var(--pad); right: 0; translate: calc(var(--s) + var(--pad)) 0; }
  .right .seat { top: var(--pad); left: 0; translate: calc(-1 * var(--s) - var(--pad)) 0; }
  .top.show .seat { translate: 0 calc(var(--s) - var(--out)); }
  .bottom.show .seat { translate: 0 calc(var(--out) - var(--s)); }
  .left.show .seat { translate: calc(var(--s) - var(--out)) 0; }
  .right.show .seat { translate: calc(var(--out) - var(--s)) 0; }
  /* 内側では、縁の外に隠れていて、内へ滑り込む */
  .inside .top .seat { bottom: auto; top: 0; translate: 0 calc(-1 * var(--s) - var(--pad)); }
  .inside .bottom .seat { top: auto; bottom: 0; translate: 0 calc(var(--s) + var(--pad)); }
  .inside .left .seat { right: auto; left: 0; translate: calc(-1 * var(--s) - var(--pad)) 0; }
  .inside .right .seat { left: auto; right: 0; translate: calc(var(--s) + var(--pad)) 0; }
  .inside .top.show .seat { translate: 0 calc(var(--out) - var(--s)); }
  .inside .bottom.show .seat { translate: 0 calc(var(--s) - var(--out)); }
  .inside .left.show .seat { translate: calc(var(--out) - var(--s)) 0; }
  .inside .right.show .seat { translate: calc(var(--s) - var(--out)) 0; }

  /*
   * 忍者。居場所の真ん中に置き、大きさと向きを変える。
   * 上下の縁では、頭のてっぺんから出る。左右の縁では、立ったまま横へ滑り、顔を半分だけ出す
   */
  .nin {
    position: absolute;
    inset-block-start: calc(50% - var(--size) / 2);
    inset-inline-start: calc(50% - var(--size) / 2);
    inline-size: var(--size);
    block-size: var(--size);
    box-sizing: border-box;
    padding: 0;
    border: 2px solid var(--paper);
    border-radius: 50%;
    background: var(--dark);
    scale: calc(var(--k) * var(--flip, 1)) var(--k);
    rotate: var(--turn);
    visibility: hidden;
    pointer-events: auto;
    cursor: pointer;
    touch-action: manipulation;
    transition: visibility 0s 0.45s;
    -webkit-tap-highlight-color: transparent;
  }
  .nin[hidden] { display: none; }
  /* 隠れている間は visibility で消す。読み上げにも、Tab の順にも出ない */
  .nin.out {
    visibility: visible;
    transition: visibility 0s;
    animation: wiggle 1.6s ease-in-out 0.6s infinite;
  }
  .nin:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  /* 指で操作する端末では、押せる範囲を、頭のまわりへ広げる(見えている部分だけでは、指には小さい) */
  .reach { display: none; position: absolute; inset: -16px; border-radius: 50%; }
  @media (pointer: coarse) { .reach { display: block; } }
  @keyframes wiggle {
    0%, 100% { rotate: var(--turn); }
    25% { rotate: calc(var(--turn) - 5deg); }
    75% { rotate: calc(var(--turn) + 5deg); }
  }
  /* 顔 */
  .nin::before {
    content: "";
    position: absolute;
    inset: 10px 1px auto;
    block-size: 12px;
    border-radius: 6px;
    background: #f3d9b8;
  }
  /* 目 */
  .nin::after {
    content: "";
    position: absolute;
    inset-inline-start: 9px;
    inset-block-start: 14px;
    inline-size: 4px;
    block-size: 4px;
    border-radius: 50%;
    background: var(--dark);
    box-shadow: 12px 0 0 var(--dark);
    translate: var(--look, 0px) 0;
  }
  /*
   * 位ごとの見た目。下忍の形はそのままに、位が上がるごとに、身に着ける物を足す。
   * 中忍 = 朱の鉢巻。上忍 = 鉢巻に銀の額当てと、背中の刀。目は、丸 → 浅く切った目 → 鋭い目。
   */
  .cap, .tails, .plate, .back { display: none; position: absolute; }
  :host([showing="chunin"]) :is(.cap, .tails),
  :host([showing="jonin"]) :is(.cap, .tails, .plate, .back) { display: block; }
  /* 鉢巻。頭の丸みの中に収める */
  .cap {
    inset: 0;
    overflow: hidden;
    border-radius: 50%;
  }
  .band {
    position: absolute;
    inset: 3px 0 auto;
    block-size: 5px;
    background: var(--accent);
  }
  /* 結び目のたれ。頭の後ろに 2 本 */
  .tails {
    inset-inline-end: -9px;
    inset-block-start: 4px;
    inline-size: 12px;
    block-size: 4px;
    border-radius: 2px;
    background: var(--accent);
    rotate: 24deg;
    transform-origin: 0 50%;
  }
  .tails::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 2px;
    background: inherit;
    rotate: 26deg;
    transform-origin: 0 50%;
  }
  /* 中忍の目。内側の上を、浅く斜めに切る */
  :host([showing="chunin"]) .nin::after {
    inset-inline-start: 8px;
    inset-block-start: 13px;
    inline-size: 18px;
    block-size: 6px;
    border-radius: 0;
    background:
      radial-gradient(circle at 3px 50%, var(--dark) 2.4px, transparent 2.7px),
      radial-gradient(circle at 15px 50%, var(--dark) 2.4px, transparent 2.7px);
    box-shadow: none;
    clip-path: polygon(0 0, 50% 55%, 100% 0, 100% 100%, 0 100%);
  }
  /* 鋭い目。内側の上を斜めに切る */
  :host([showing="jonin"]) .nin::after {
    inset-inline-start: 6px;
    inset-block-start: 12.5px;
    inline-size: 20px;
    block-size: 7px;
    border-radius: 0;
    background:
      radial-gradient(circle at 3.5px 50%, var(--dark) 3.2px, transparent 3.5px),
      radial-gradient(circle at 16.5px 50%, var(--dark) 3.2px, transparent 3.5px);
    box-shadow: none;
    clip-path: polygon(0 0, 50% 62%, 100% 0, 100% 100%, 0 100%);
  }
  /* 額当て */
  .plate {
    inset-inline-start: 9.5px;
    inset-block-start: 1.5px;
    inline-size: 15px;
    block-size: 8px;
    box-sizing: border-box;
    border: 1.5px solid var(--dark);
    border-radius: 2.5px;
    background: linear-gradient(#f4f6f7, #b9c2c9);
  }
  /*
   * 背中の刀。柄が、頭の後ろから肩の上へ斜めにのぞく。
   * 頭の丸の内側は切り抜いて、頭の前には出さない。
   */
  .back {
    inset: -18px;
    pointer-events: none;
    -webkit-mask-image: radial-gradient(circle at 50% 50%, #0000 22.5px, #000 23px);
    mask-image: radial-gradient(circle at 50% 50%, #0000 22.5px, #000 23px);
  }
  .hilt {
    position: absolute;
    box-sizing: border-box;
    border: 1.5px solid var(--dark);
    rotate: -34deg;
    inset-inline-start: 17px;
    inset-block-start: 2.5px;
    inline-size: 7px;
    block-size: 18px;
    border-radius: 2px;
    background:
      repeating-linear-gradient(45deg, #0000 0 2.5px, var(--dark) 2.5px 3.5px),
      repeating-linear-gradient(-45deg, #0000 0 2.5px, var(--dark) 2.5px 3.5px),
      var(--accent);
  }
  /* 鍔 */
  .hilt::after {
    content: "";
    position: absolute;
    inset-inline: -4px;
    inset-block-end: -4px;
    block-size: 4px;
    box-sizing: border-box;
    border: 1.5px solid var(--dark);
    border-radius: 2px;
    background: #a9896a;
  }
  /* 上忍は、出入りが速い */
  :host([showing="jonin"]) .seat { transition-duration: 0.28s; }
  :host([showing="jonin"]) .nin:not(.out) { transition-delay: 0.28s; }

  /* 煙や文字の台。忍者が顔を出していた所に、同じ大きさで重ねる */
  .fx {
    --center: clamp(calc(var(--s) / 2), var(--pos), calc(100% - var(--s) / 2));
    --along: calc(var(--center) - var(--size) / 2);
    --off: calc(var(--s) / 2 - var(--out) - var(--size) / 2);
    position: absolute;
    inline-size: var(--size);
    block-size: var(--size);
    scale: var(--k);
  }
  .fx.top { left: var(--along); top: 0; translate: 0 var(--off); }
  .fx.bottom { left: var(--along); bottom: 0; translate: 0 calc(-1 * var(--off)); }
  .fx.left { top: var(--along); left: 0; translate: var(--off) 0; }
  .fx.right { top: var(--along); right: 0; translate: calc(-1 * var(--off)) 0; }
  /* 内側では、丸太や文字が縁で切れないよう、少し内へ寄せる。箱が浅ければ、その真ん中に置く */
  .inside .fx { --in: calc(30px * var(--k)); translate: none; }
  .inside .fx.top { top: calc(min(var(--in), 50%) - var(--size) / 2); }
  .inside .fx.bottom { bottom: calc(min(var(--in), 50%) - var(--size) / 2); }
  .inside .fx.left { left: calc(min(var(--in), 50%) - var(--size) / 2); }
  .inside .fx.right { right: calc(min(var(--in), 50%) - var(--size) / 2); }
  .puff {
    position: absolute;
    inset: 20%;
    box-sizing: border-box;
    border: 2px solid var(--dark);
    border-radius: 50%;
    background: #f6f3ec;
    opacity: 0;
  }
  .fx.go .puff { animation: puff 520ms ease-out; }
  .fx.go .puff:nth-child(2) { --dx: -16px; --dy: -8px; animation-delay: 40ms; }
  .fx.go .puff:nth-child(3) { --dx: 15px; --dy: -11px; animation-delay: 80ms; }
  @keyframes puff {
    0% { opacity: 1; scale: 0.3; }
    100% { opacity: 0; scale: 1.5; translate: var(--dx, 0) var(--dy, -4px); }
  }
  /* 変わり身の丸太。ぽんと跳ねて、回りながら落ちる */
  .log {
    position: absolute;
    inset-inline-start: calc(50% - 28px);
    inset-block-start: calc(50% - 15px);
    inline-size: 56px;
    block-size: 30px;
    opacity: 0;
  }
  .fx.go[data-kind="kawarimi"] .log { animation: log 1000ms linear; }
  @keyframes log {
    0% { opacity: 1; translate: 0 0; rotate: -8deg; animation-timing-function: ease-out; }
    22% { opacity: 1; translate: 0 -9px; rotate: 4deg; animation-timing-function: ease-in; }
    60% { opacity: 1; translate: 0 6px; rotate: 16deg; }
    100% { opacity: 0; translate: 0 16px; rotate: 24deg; }
  }
  .word {
    position: absolute;
    --shift: -50%;
    --rise: 0px;
    inset-block-end: 100%;
    inset-inline-start: 50%;
    translate: var(--shift) var(--rise);
    padding: 2px 8px;
    border-radius: 4px;
    background: var(--dark);
    color: var(--paper);
    font: 700 0.8rem / 1.4 system-ui, sans-serif;
    white-space: nowrap;
    /* 文字は、忍者の大きさに関わらず、同じ大きさで出す */
    scale: calc(1 / var(--k));
    transform-origin: 50% 100%;
    opacity: 0;
  }
  .fx.go .word { animation: word 1300ms ease-out; }
  @keyframes word {
    0% { opacity: 0; translate: var(--shift) calc(var(--rise) + 6px); }
    15%, 75% { opacity: 1; translate: var(--shift) calc(var(--rise) - 4px); }
    100% { opacity: 0; translate: var(--shift) calc(var(--rise) - 12px); }
  }
  /*
   * 内側では、文字を煙の横に出して、箱の中に収める。箱が低くても、上下で切れない。
   * 横は、箱の広い側へ出す(左右の縁は内へ。上下の縁は、縁の上の位置で決める)。
   */
  .inside .fx .word {
    --shift: 0%;
    --rise: -50%;
    inset-block-end: auto;
    inset-block-start: 50%;
    inset-inline-start: calc(100% + 6px);
    transform-origin: 0 50%;
  }
  .inside .fx.right .word,
  .inside .fx[data-side="end"]:is(.top, .bottom) .word {
    inset-inline-start: auto;
    inset-inline-end: calc(100% + 6px);
    transform-origin: 100% 50%;
  }

  @media (prefers-reduced-motion: reduce) {
    .seat, .nin, .nin.out { transition: none; animation: none; }
    .fx.go .puff { animation: none; }
    .fx.go[data-kind="kawarimi"] .log { animation: word-still 1600ms linear; }
    .fx.go .word { animation: word-still 1600ms linear; }
    @keyframes word-still { 0%, 90% { opacity: 1; } 100% { opacity: 0; } }
  }
</style>
<div class="body"><slot></slot></div>
<div class="frame">
  <div class="hole top">
    <span class="seat">
      <button class="nin" part="ninja" type="button" hidden>
        <span class="reach"></span>
        <span class="back"><span class="hilt"></span></span>
        <span class="tails"></span>
        <span class="cap"><span class="band"></span></span>
        <span class="plate"></span>
      </button>
    </span>
  </div>
  <span class="fx" aria-hidden="true">
    <span class="puff"></span><span class="puff"></span><span class="puff"></span>
    <svg class="log" viewBox="0 0 60 32">
      <defs>
        <linearGradient id="bark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#a9703a" /><stop offset="0.45" stop-color="#8a5a2b" /><stop offset="1" stop-color="#57371a" />
        </linearGradient>
      </defs>
      <path d="M19 8 20.5 2h7L29 8z" fill="#7a4d24" stroke="#17100a" stroke-width="1.6" stroke-linejoin="round" />
      <ellipse cx="24" cy="2.4" rx="3.2" ry="1.3" fill="#e8cfa2" stroke="#17100a" stroke-width="1" />
      <rect x="2" y="7" width="50" height="22" rx="7" fill="url(#bark)" stroke="#17100a" stroke-width="2" />
      <path d="M9 10.5h28" stroke="#c9935a" stroke-width="1.4" stroke-linecap="round" opacity="0.7" />
      <path d="M7 14.5h8m6-.5h11M10 19h5m12-.5h10M6.5 23.5h11m7 .5h9M14 26.5h13" fill="none" stroke="#4d2f14" stroke-width="1.2" stroke-linecap="round" />
      <ellipse cx="20.5" cy="19.5" rx="3.3" ry="2.4" fill="#4d2f14" />
      <ellipse cx="20.5" cy="19.5" rx="1.4" ry="1" fill="#24150a" />
      <ellipse cx="50" cy="18" rx="7" ry="11" fill="#e8cfa2" stroke="#17100a" stroke-width="2" />
      <ellipse cx="50" cy="18" rx="4.8" ry="8" fill="none" stroke="#b98450" stroke-width="1" />
      <ellipse cx="50" cy="18" rx="2.8" ry="4.8" fill="none" stroke="#b98450" stroke-width="1" />
      <ellipse cx="50" cy="18" rx="1" ry="1.8" fill="#b98450" />
      <path d="m50.5 17 3.5-6.5" stroke="#8a5a2b" stroke-width="1" stroke-linecap="round" />
    </svg>
    <span class="word" part="word"></span>
  </span>
</div>
<span class="say" role="status" style="position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)"></span>
`;
