import { prefersReducedMotion } from "@ninja-ui/core/shared/a11y";

/**
 * 隠れ忍者(仮の案)。
 *
 * 包んだ物(カードなど)の陰に忍者が隠れていて、縁から顔を出す。
 * 押すと、位ごとの確率で変わり身を使って逃げ、別の場所から顔を出す
 * (隠れ場所が 1 つしか無い時は、同じ縁の離れた位置から出る)。逃げなかった時に、見つけた事になる。
 * 中身はそのまま表示する。忍者は中身の後ろに居るので、中身の操作は邪魔しない。
 *
 * 位は 3 つ。位ごとに「出る割合」と「変わり身の確率」を持つ。
 * `rank` を書かなければ、出る割合に従って、その場で位が決まる。
 *
 * | 位   | 出る割合 | 変わり身 | 回数の上限 | じっとしているか           |
 * | ---- | -------- | -------- | ---------- | -------------------------- |
 * | 下忍 | 60       | 20%      | 1          | 押されるまで動かない       |
 * | 中忍 | 30       | 50%      | 2          | 3.2 秒で引っ込み、場所を移る |
 * | 上忍 | 10       | 80%      | 4          | 1.5 秒で引っ込み、でたらめに移る |
 *
 * 属性:
 * - `rank`: genin / chunin / jonin。書くと、その位に決まる(`variant` でも同じ。omakase は「書かない」と同じ)
 * - `odds`: 出る割合を、下忍・中忍・上忍の順に書く(例: "1 1 2")。`rank` が無い時だけ使う
 * - `spots`: 顔を出す場所の並び(例: "top 25%, right 40%")。縁は top / right / bottom / left
 * - `once`: 見つけたら、そこで終わる(`once="false"` は、書いていないのと同じ)
 * - `size`: 忍者の大きさ。s(30px)/ m(46px)/ l(60px)。
 *   書かなければ、出る縁の長さに合わせて、m を上限に縮む。s より短い縁には出ない
 *   (どの縁も短ければ、s で出す)
 *
 * - `place`: outside(既定。縁の外側に出る)/ inside(縁の内側に出る)。
 *   inside は、箱の外へ何も出ない。包んだ物に枠線があれば、その内側の線から出る(枠線は手前に残る)。
 *   代わりに、忍者が中身の手前に出て、その下の物は、出ている間は押せない。
 *   中身に `z-index` があって忍者が隠れる時は、`--ninja-layer` に、それより大きい数を書く(既定は 1)。
 *   中身が空でもよいので、画面に重ねて使える
 *   (この部品に `position: fixed; inset: 0; pointer-events: none` を書く)
 *
 * 見つけると、少しして、次の忍者が来る(位は決め直す)。`once` を書くと、来ない。
 * 見つかっている間は `found` 属性が付く。今の位は `showing` 属性に出る。
 * イベント: `peek`(顔を出した)、`kawarimi`(逃げた)、`found`(見つけた)。どれも `detail.rank` に位が入る。
 * `reset()` で、最初からやり直す。`rank`・`odds`・`spots` を変えた時も、やり直す
 * (`size` と `place` は、その場で合わせるだけ)。
 * `refit()` で、置き場所を測り直す。大きさの変化は自動で追うので、位置だけを動かした時に呼ぶ。
 * 中身が空の間と、中身が見えない間は、出ない。
 *
 * 外から変えられる所: `--ninja-vermilion`(鉢巻の色)、`--ninja-ink`(墨の色)、`--ninja-paper`(紙の色)、
 * `--ninja-layer`(内側に出す時の重なりの順)、
 * `--ninja-peek`(縁の外へ出る長さ。m の時の値で、既定は 26px。大きさに比例する)、part: `ninja`、`word`(出る文字)
 *
 * 左右の縁では、立ったまま横から覗く。どの位も、覗いている方向を向く(右を向く時は、左右を反転する)。
 * 鉢巻の結び目は頭の後ろ(壁の側)に、上忍の刀の柄は向いている側の肩の上に来る。
 *
 * 忍者は、包んだ最初の要素の縁に付く。縁の外だけが見える枠の中を滑るので、
 * 中身の大きさや背景には頼らない。
 *
 * 置く時の条件(3 つ目から後ろは、`place="outside"` の時):
 * - この部品は `display: block` の箱になる。文中の物や、flex / grid の子を包む時は、
 *   この部品の側に `display`(文中なら `inline-block`)や `flex` などを書く
 * - 包んだ物を `transform` で動かすと、忍者は付いて来ない。動かす時は、この部品ごと動かす
 * - 縁の外に、空きが要る。忍者は縁の外へ 26px(上忍の刀は 40px)、文字は 52px ほど出て、
 *   そこにある物に重なる。重なった所は、忍者が押される。
 *   空きが取れない時は、`--ninja-peek` を小さくするか、`spots` で空いている縁だけを選ぶ
 * - `overflow: hidden` の入れ物の中では、はみ出した分が切れる
 * - 画面や、スクロールする入れ物の端に付けて置くと、端の側へ 42px ほどスクロールが増える。
 *   `spots` で内側の縁を選ぶ
 *
 * 時間で引っ込む的なので、大事な操作をこの先に置かない事。
 * 「動きを減らす」の時は、どの位も、顔を出したまま動かない。
 */

export type Rank = "genin" | "chunin" | "jonin";
type Edge = "top" | "right" | "bottom" | "left";
type Spot = [Edge, string];

interface RankInfo {
  label: string;
  /** 位を書かなかった時に、この位が出る割合 */
  appear: number;
  /** 押された時に、変わり身が出る確率 */
  dodge: number;
  /** 変わり身を使える回数。使い切ると、次は必ず見つかる */
  maxDodges: number;
  /** 顔を出している時間(ms)。0 なら、押されるまで動かない */
  stayMs: number;
  /** 引っ込んでから、次の場所で顔を出すまで(ms) */
  awayMs: number;
}

export const RANKS: Record<Rank, RankInfo> = {
  genin: { label: "下忍", appear: 60, dodge: 0.2, maxDodges: 1, stayMs: 0, awayMs: 0 },
  chunin: { label: "中忍", appear: 30, dodge: 0.5, maxDodges: 2, stayMs: 3200, awayMs: 700 },
  jonin: { label: "上忍", appear: 10, dodge: 0.8, maxDodges: 4, stayMs: 1500, awayMs: 450 },
};
const ORDER: Rank[] = ["genin", "chunin", "jonin"];
const EDGES: Edge[] = ["top", "right", "bottom", "left"];
const DEFAULT_SPOTS: Spot[] = [
  ["top", "24%"],
  ["right", "45%"],
  ["top", "74%"],
  ["left", "55%"],
];

const FIRST_MS = 900;
const RETREAT_MS = 450;
const ESCAPE_MS = 500;
const AGAIN_MS = 600;
const NEXT_NINJA_MS = 3200;

/** 出る割合に従って、位を選ぶ。roll は 0 以上 1 未満の数 */
export function pickRank(weights: number[], roll: number): Rank {
  const usable = ORDER.map((_, i) => Math.max(0, Number(weights[i]) || 0));
  const total = usable.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return "genin";
  let rest = roll * total;
  for (const [i, rank] of ORDER.entries()) {
    rest -= usable[i] ?? 0;
    if (rest < 0) return rank;
  }
  return "jonin";
}

/** 忍者の大きさ(px)。絵は m で描いてあり、他は拡大・縮小して出す */
export const SIZES = { s: 30, m: 46, l: 60 } as const;

/**
 * 長さ length の縁に出す忍者の大きさ(px)を決める。
 * 大きさを書いていれば、それを使う。書いていなければ、縁に収まるよう、m を上限に縮める。
 * s でも収まらない縁には出せないので、null を返す。長さが分からない(0 以下)時は、m にする。
 */
export function sizeFor(length: number, given: string | null): number | null {
  const name = (given ?? "").trim().toLowerCase();
  if (Object.hasOwn(SIZES, name)) return SIZES[name as keyof typeof SIZES];
  if (!(length > 0)) return SIZES.m;
  if (length < SIZES.s) return null;
  return Math.min(SIZES.m, length);
}

/** "top 25%, right 40%" を読む。読めない物は捨て、1 つも無ければ既定の並びを返す */
export function parseSpots(text: string | null): Spot[] {
  const spots: Spot[] = [];
  for (const item of (text ?? "").split(",")) {
    const [edge, position] = item.trim().split(/\s+/);
    if (!EDGES.includes(edge as Edge)) continue;
    spots.push([
      edge as Edge,
      /^\d+(\.\d+)?%$/.test(position ?? "") ? (position as string) : "50%",
    ]);
  }
  return spots.length > 0 ? spots : DEFAULT_SPOTS;
}

/** 同じ縁の上で、position("50%" など)から離れた位置を返す。少なくとも、縁の 1/4 は離す */
export function awayFrom(position: string): string {
  const at = Number.parseFloat(position);
  return `${at <= 50 ? Math.max(at + 35, 75) : Math.min(at - 35, 25)}%`;
}

const template = document.createElement("template");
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

export default class KakureNinja extends HTMLElement {
  static observedAttributes = ["rank", "variant", "odds", "spots", "size", "place"];

  /** 確率に使う乱数。検査で差し替える */
  random: () => number = Math.random;

  #nin: HTMLButtonElement;
  #seat: HTMLElement;
  #hole: HTMLElement;
  #frame: HTMLElement;
  #slot: HTMLSlotElement;
  #body: HTMLElement;
  #sizes: ResizeObserver | undefined;
  /** 押した時に、忍者に焦点があったか。逃げた先でも、続けて押せるようにする */
  #hadFocus = false;
  /** 接続が済んだか。読み込み時に、属性の数だけやり直すのを防ぐ */
  #ready = false;
  /** 隠れる物が無くて待っている間の、出るまでの待ち時間(ms) */
  #waiting: number | undefined;
  #fx: HTMLElement;
  #word: HTMLElement;
  #say: HTMLElement;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #rank: Rank = "genin";
  #spots: Spot[] = DEFAULT_SPOTS;
  #at = 0;
  /** 今、忍者が居る場所 */
  #here: Spot = DEFAULT_SPOTS[0] as Spot;
  /** 変わり身で逃げてきた場所。次は、ここを避けて出る */
  #from: Spot | undefined;
  /** 包んだ物の枠線の太さ(上・右・下・左)。内側に出す時だけ入る */
  #line: [number, number, number, number] = [0, 0, 0, 0];
  #dodges = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.appendChild(template.content.cloneNode(true));
    this.#nin = root.querySelector(".nin") as HTMLButtonElement;
    this.#seat = root.querySelector(".seat") as HTMLElement;
    this.#hole = root.querySelector(".hole") as HTMLElement;
    this.#frame = root.querySelector(".frame") as HTMLElement;
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#body = root.querySelector(".body") as HTMLElement;
    this.#body.addEventListener("blur", () => this.#body.removeAttribute("tabindex"));
    this.#slot.addEventListener("slotchange", () => this.#watch());
    this.#fx = root.querySelector(".fx") as HTMLElement;
    this.#word = root.querySelector(".word") as HTMLElement;
    this.#say = root.querySelector(".say") as HTMLElement;
    this.#nin.addEventListener("click", () => this.#poke());
  }

  connectedCallback(): void {
    this.#ready = true;
    this.#syncPlace();
    this.#watch();
    // once で終わった物は、付け直しても復活させない
    if (this.hasAttribute("found") && this.#once()) return;
    this.reset();
  }

  disconnectedCallback(): void {
    this.#ready = false;
    this.#waiting = undefined;
    clearTimeout(this.#timer);
    this.#sizes?.disconnect();
    this.#sizes = undefined;
  }

  /** 包んだ最初の要素を見張り、大きさが変わるたびに、枠を合わせ直す */
  #watch(): void {
    this.#sizes?.disconnect();
    this.#sizes = undefined;
    if (!this.isConnected) return;
    if (typeof ResizeObserver === "function") {
      const target = this.#slot.assignedElements()[0];
      this.#sizes = new ResizeObserver(() => this.refit());
      this.#sizes.observe(this);
      if (target) this.#sizes.observe(target);
    }
    this.refit();
  }

  /** 包んだ最初の要素。箱を測れない時は null */
  #target(): HTMLElement | null {
    const target = this.#slot.assignedElements()[0];
    const measurable =
      target instanceof HTMLElement &&
      target.offsetParent === this &&
      target.offsetWidth > 0 &&
      target.offsetHeight > 0;
    return measurable ? target : null;
  }

  /**
   * 枠を、包んだ最初の要素の箱に重ねる。測れない時は、この部品の箱に重ねる。
   * 内側に出す時は、枠線の内側の線に合わせる。枠線が忍者の手前に残り、壁の陰から覗く形になる。
   */
  #overlay(): void {
    const target = this.#target();
    const frame = this.#frame.style;
    const line = this.#inside() ? getComputedStyle(target ?? this) : null;
    const px = (value: string | undefined): number => Number.parseFloat(value ?? "") || 0;
    const [top, right, bottom, left] = [
      px(line?.borderTopWidth),
      px(line?.borderRightWidth),
      px(line?.borderBottomWidth),
      px(line?.borderLeftWidth),
    ] as [number, number, number, number];
    this.#line = [top, right, bottom, left];
    if (target) {
      frame.top = `${target.offsetTop + top}px`;
      frame.left = `${target.offsetLeft + left}px`;
      frame.right = "auto";
      frame.bottom = "auto";
      frame.width = `${target.offsetWidth - left - right}px`;
      frame.height = `${target.offsetHeight - top - bottom}px`;
    } else {
      for (const side of ["top", "left", "right", "bottom"] as const) frame[side] = "";
      frame.width = "";
      frame.height = "";
    }
    // 角の丸みも、枠線の内側の線に合わせる(px で書かれた丸みだけ)
    const round = (value: string | undefined, a: number, b: number): number =>
      value?.trim().endsWith("px") ? Math.max(0, px(value) - Math.max(a, b)) : 0;
    const corners = [
      round(line?.borderTopLeftRadius, top, left),
      round(line?.borderTopRightRadius, top, right),
      round(line?.borderBottomRightRadius, bottom, right),
      round(line?.borderBottomLeftRadius, bottom, left),
    ];
    if (corners.every((corner) => corner === 0)) frame.borderRadius = "";
    else if (corners.every((corner) => corner === corners[0]))
      frame.borderRadius = `${corners[0]}px`;
    else frame.borderRadius = corners.map((corner) => `${corner}px`).join(" ");
  }

  /**
   * 置き場所を測り直す。包んだ物の大きさが変わった時は、自動で呼ばれる。
   * 大きさを変えずに位置だけを動かした時は、これを呼ぶ。
   */
  refit(): void {
    if (!this.isConnected) return;
    this.#overlay();
    if (this.#waiting !== undefined) {
      if (this.#blank()) return;
      const delay = this.#waiting;
      this.#waiting = undefined;
      this.#place(delay);
      return;
    }
    if (this.#nin.classList.contains("out") && this.#lost()) {
      // 居場所が無くなった。引っ込んで、出られる所から出直す
      clearTimeout(this.#timer);
      this.#hadFocus = this.shadowRoot?.activeElement === this.#nin;
      this.#hide();
      this.#timer = setTimeout(() => this.#place(AGAIN_MS), RETREAT_MS);
      return;
    }
    const edge = this.#spots[this.#at % this.#spots.length]?.[0];
    if (edge) this.#scale(this.#sizeAt(edge) ?? SIZES.s);
  }

  /** 隠れる物が無いか。中身が空の時と、箱が潰れている(見えない)時 */
  #blank(): boolean {
    const filled = this.#slot
      .assignedNodes()
      .some((node) => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim());
    // 内側に出す時は、この部品の箱そのものが居場所になるので、中身が空でもよい
    if (!filled && !this.#inside()) return true;
    // 大きさを測れない環境では、箱の大きさでは判断しない
    if (!(this.ownerDocument.documentElement.clientWidth > 0)) return false;
    const box = this.#target() ?? this;
    return !(box.offsetWidth > 0 && box.offsetHeight > 0);
  }

  /** 今の縁に、居られなくなったか。隠れる物が無い時と、縁が短くなり、他に出られる縁がある時 */
  #lost(): boolean {
    if (this.#blank()) return true;
    const edge = this.#spots[this.#at % this.#spots.length]?.[0];
    if (!edge || this.#sizeAt(edge) !== null) return false;
    return this.#spots.some(([other]) => this.#sizeAt(other) !== null);
  }

  /** 焦点を動かしてよいか。利用者が他へ焦点を移していたら、奪わない */
  #focusFree(): boolean {
    const here = (this.getRootNode() as Document | ShadowRoot).activeElement;
    const top = this.ownerDocument.activeElement;
    return here === this || !top || top === this.ownerDocument.body;
  }

  #inside(): boolean {
    return (this.getAttribute("place") ?? "").trim().toLowerCase() === "inside";
  }

  #syncPlace(): void {
    this.#frame.classList.toggle("inside", this.#inside());
  }

  #once(): boolean {
    const value = this.getAttribute("once");
    return value !== null && value.trim().toLowerCase() !== "false";
  }

  /** その縁に出す時の、忍者の大きさ(px)。出せない縁なら null */
  #sizeAt(edge: Edge): number | null {
    const box = this.#target() ?? this;
    // 内側では、枠線の内側の長さで決める
    const [top, right, bottom, left] = this.#line;
    const length =
      edge === "top" || edge === "bottom"
        ? box.offsetWidth - left - right
        : box.offsetHeight - top - bottom;
    return sizeFor(length, this.getAttribute("size"));
  }

  #scale(px: number): void {
    this.#hole.style.setProperty("--k", String(px / SIZES.m));
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (!this.#ready || old === value) return;
    // 大きさや、出す側だけを変えた時は、位を決め直さない
    if (name === "size" || name === "place") {
      this.#syncPlace();
      this.refit();
    } else this.reset();
  }

  /** 最初からやり直す。位を書いていなければ、決め直す */
  reset(): void {
    clearTimeout(this.#timer);
    if (!this.isConnected) return;
    const given = (this.getAttribute("rank") ?? this.getAttribute("variant") ?? "")
      .trim()
      .toLowerCase() as Rank;
    const odds = (this.getAttribute("odds") ?? "").trim();
    this.#rank = ORDER.includes(given)
      ? given
      : pickRank(
          odds ? odds.split(/[\s,]+/).map(Number) : ORDER.map((rank) => RANKS[rank].appear),
          this.random(),
        );
    this.#spots = parseSpots(this.getAttribute("spots"));
    this.#at = 0;
    this.#dodges = 0;
    this.#hadFocus = false;
    this.#waiting = undefined;
    this.#from = undefined;
    this.removeAttribute("found");
    this.setAttribute("showing", this.#rank);
    this.#nin.setAttribute("aria-label", `隠れている${RANKS[this.#rank].label}`);
    this.#place(FIRST_MS);
  }

  /** 忍者を今の隠れ場所に置き、delay の後に顔を出す */
  #place(delay: number): void {
    const info = RANKS[this.#rank];
    if (this.#blank()) {
      // 隠れる物が無い間は出さない。中身が入るか、箱が出来たら、refit から出直す
      this.#nin.hidden = true;
      this.#hide();
      this.#waiting = delay;
      return;
    }
    this.#overlay();
    // 忍者が収まらない縁は飛ばす。どの縁にも収まらなければ、今の縁に s で出す
    const count = this.#spots.length;
    let px: number | null = null;
    for (let skip = 0; skip < count && px === null; skip++) {
      const at = (this.#at + skip) % count;
      px = this.#sizeAt((this.#spots[at] as Spot)[0]);
      if (px !== null) this.#at = at;
    }
    let [edge, position] = this.#spots[this.#at % count] as Spot;
    const from = this.#from;
    if (from && from[0] === edge && from[1] === position) {
      // 逃げた場所へは戻らない。他に出られる場所があれば、そこへ。無ければ、同じ縁の離れた位置へ
      let found = false;
      for (let skip = 1; skip < count && !found; skip++) {
        const at = (this.#at + skip) % count;
        const [otherEdge, otherPosition] = this.#spots[at] as Spot;
        const size = this.#sizeAt(otherEdge);
        if (size === null || (otherEdge === edge && otherPosition === position)) continue;
        found = true;
        this.#at = at;
        px = size;
        edge = otherEdge;
        position = otherPosition;
      }
      if (!found) position = awayFrom(position);
    }
    this.#here = [edge, position];
    this.#nin.hidden = false;
    this.#seat.style.transition = "none";
    this.#nin.classList.remove("out");
    this.#hole.className = `hole ${edge}`;
    this.#hole.style.setProperty("--pos", position);
    this.#scale(px ?? SIZES.s);
    void this.#seat.offsetWidth;
    this.#seat.style.transition = "";
    this.#timer = setTimeout(() => {
      // 待つ間に居場所が無くなっていたら、決め直す
      if (this.#lost()) {
        this.#place(0);
        return;
      }
      this.#nin.classList.add("out");
      this.#hole.classList.add("show");
      if (this.#hadFocus && this.#focusFree()) this.#nin.focus({ preventScroll: true });
      this.#hadFocus = false;
      this.#from = undefined;
      this.#emit("peek");
      if (info.stayMs === 0 || prefersReducedMotion()) return;
      this.#timer = setTimeout(() => {
        this.#hide();
        this.#timer = setTimeout(() => {
          this.#move();
          this.#place(info.awayMs);
        }, RETREAT_MS);
      }, info.stayMs);
    }, delay);
  }

  #hide(): void {
    this.#nin.classList.remove("out");
    this.#hole.classList.remove("show");
  }

  /** 次の隠れ場所へ。上忍は、今の場所の他から、でたらめに選ぶ */
  #move(): void {
    const count = this.#spots.length;
    if (count <= 1) return;
    const step = this.#rank === "jonin" ? 1 + Math.floor(this.random() * (count - 1)) : 1;
    this.#at = (this.#at + step) % count;
  }

  #poke(): void {
    if (!this.#nin.classList.contains("out")) return;
    clearTimeout(this.#timer);
    const info = RANKS[this.#rank];
    const spot = this.#here;
    this.#hadFocus = this.shadowRoot?.activeElement === this.#nin;
    this.#hide();

    if (this.#dodges < info.maxDodges && this.random() < info.dodge) {
      this.#dodges++;
      this.#from = spot;
      this.#show("kawarimi", spot, "変わり身!");
      this.#emit("kawarimi");
      this.#move();
      this.#timer = setTimeout(() => this.#place(AGAIN_MS), ESCAPE_MS);
      return;
    }

    this.setAttribute("found", "");
    this.#show("found", spot, `${info.label}を見つけた`);
    this.#emit("found");
    this.#timer = setTimeout(() => {
      this.#nin.hidden = true;
      // 忍者を消すと焦点が行き場を失うので、包んだ中身の側へ渡す。渡す時だけ、焦点を受けられるようにする
      if (this.#hadFocus && this.#focusFree()) {
        this.#body.tabIndex = -1;
        this.#body.focus({ preventScroll: true });
      }
      this.#hadFocus = false;
      if (this.#once()) return;
      this.#timer = setTimeout(() => this.reset(), NEXT_NINJA_MS);
    }, RETREAT_MS);
  }

  /** 忍者が居た所に、煙と文字を出す。変わり身の時は、丸太も残す */
  #show(kind: "kawarimi" | "found", [edge, position]: Spot, text: string): void {
    // 煙は、押した時の忍者の大きさで出す。出ている間に忍者の大きさが変わっても、引きずられない
    this.#fx.style.setProperty("--k", this.#hole.style.getPropertyValue("--k") || "1");
    this.#fx.style.setProperty("--pos", position);
    this.#word.textContent = text;
    this.#say.textContent = text;
    this.#fx.dataset.kind = kind;
    this.#fx.dataset.side = Number.parseFloat(position) > 50 ? "end" : "start";
    this.#fx.className = `fx ${edge}`;
    void this.#fx.offsetWidth;
    this.#fx.classList.add("go");
  }

  #emit(type: string): void {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { rank: this.#rank } }));
  }
}
