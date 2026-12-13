import { kindInfo, kindLabel } from "@ninja-ui/labs/kinds";
import { defineLab, findLab, type Lab, labs } from "@ninja-ui/labs/registry";
import { type Ambient, createFx } from "./fx";
import { allFound, createHunt, foundCount, NINJA_RANKS, nextSpot, poke, type Rank } from "./hunt";

/**
 * 入口のページ。からくり屋敷の部屋を、墨の刷毛で替えながら進む。
 * 動かし方の設計は docs/site-entrance.md にある。
 */

type Edge = "top" | "right" | "bottom" | "left";
/** 忍者の隠れ場所。どの端の、どの位置か */
type Spot = [edge: Edge, position: string];

interface Room {
  id: string;
  label: string;
  /** 後ろに敷く大きな字 */
  mark: string;
  dark: boolean;
  /** 部屋に漂う物 */
  ambient: Ambient;
  /** 隠れている忍者の位。忍者のいない部屋には無い */
  rank?: Rank;
  /** 隠れ場所。変わり身の時と、じっとしていない位の時に、別の場所へ移る */
  spots?: Spot[];
  /** 仕掛けを解くまで、札にも数にも出さない部屋 */
  secret?: boolean;
}

const ROOMS: Room[] = [
  { id: "genkan", label: "玄関", mark: "絡繰", dark: false, ambient: "leaves" },
  {
    id: "osu",
    label: "押す部屋",
    mark: "押",
    dark: false,
    ambient: "drips",
    rank: "genin",
    spots: [
      ["top", "66%"],
      ["left", "42%"],
    ],
  },
  {
    id: "shiraseru",
    label: "知らせる部屋",
    mark: "報",
    dark: true,
    ambient: "fireflies",
    rank: "chunin",
    spots: [
      ["right", "52%"],
      ["top", "22%"],
      ["left", "30%"],
    ],
  },
  {
    id: "matsu",
    label: "待つ部屋",
    mark: "待",
    dark: false,
    ambient: "rain",
    rank: "jonin",
    spots: [
      ["bottom", "11%"],
      ["right", "30%"],
      ["top", "38%"],
      ["left", "62%"],
      ["top", "78%"],
    ],
  },
  { id: "kakushi", label: "隠し部屋", mark: "隠", dark: true, ambient: "dust", secret: true },
];

/** 鍵が無い時に、壁を叩くと出る字。叩くたびに次へ進む */
const LOCKED_WORDS = ["びくともしない", "鍵がかかっている", "だから、鍵が要る"];
/** 鍵がある時に、壁を叩くと出る字。言い切ると、壁が回る */
const LOOSE_WORDS = ["カタッ", "ガタガタ…"];

const PARTS = [
  "kounoti/button-shizumu",
  "kounoti/toast-yabumi",
  "kounoti/toast-kemuri",
  "kimatata/toast-makimono",
  "kounoti/loader-shuriken",
  "kounoti/badge-hanko",
  "kounoti/progress-doukasen",
  "kounoti/progress-tsunawatari",
];

/** 部屋に入ってから、忍者が顔を出すまで */
const PEEK_MS = 1400;
/** 変わり身の後、逃げた先へ移るまで */
const ESCAPE_MS = 650;
/** 逃げた先で、顔を出すまで */
const PEEK_AGAIN_MS = 500;
/** 顔を引っ込めるのにかかる時間。この後に、次の場所へ移る */
const RETREAT_MS = 450;
/** 刷毛が通り過ぎた後、次の操作を受け付けるまで */
const SETTLE_MS = 150;
/** 玄関で、導火線が燃え始めるまで */
const FUSE_HINT_MS = 1900;
/** 玄関で見せる、導火線の少しだけ燃えた量 */
const FUSE_HINT = 0.4;

/** 押す部屋。押した数がここに届くと、位の判子が付く */
const RANKS: [presses: number, name: string][] = [
  [5, "見習い"],
  [15, "下忍"],
  [30, "中忍"],
  [60, "上忍"],
  [100, "免許皆伝"],
];
/** この間隔より短く押し続けると、連打とみなす */
const COMBO_MS = 450;
const COMBO_MAX = 8;

/** 待つ部屋。何もしない時に、1 秒で進む量(100 で満ちる) */
const LOAD_PER_SEC = 2.5;
/** 手裏剣を 1 回叩いた時に、すぐ進む量 */
const HURRY_STEP = 2.5;
/** 叩いて上がる勢いの上限と、1 秒で冷める量 */
const BOOST_MAX = 3;
const BOOST_COOL = 0.9;
const LOAD_TICK_MS = 100;
/** 忍者が城に着いて、旗が上がるまで(部品の動きの長さ) */
const ARRIVE_MS = 700;
/** 満ちてから、最初に戻るまで。花火が終わるのを待つ */
const LOAD_REST_MS = 4400;

/** 知らせる部屋で切り替えて見せる、お知らせの部品 */
const TOASTS: { key: string; label: string; traits: string[] }[] = [
  {
    key: "kounoti/toast-yabumi",
    label: "矢文",
    traits: ["矢が飛ぶ", "刺さって揺れる", "自分で消える"],
  },
  {
    key: "kounoti/toast-kemuri",
    label: "煙玉",
    traits: ["×で閉じる", "煙玉が割れる", "煙が晴れると消える"],
  },
  {
    key: "kimatata/toast-makimono",
    label: "巻物",
    traits: ["軸から引き出す", "紙面に文が出る", "巻き戻る"],
  },
];

/** 知らせる部屋。弓を引き切るまでと、矢が届くのに要る引き具合 */
const PULL_MS = 900;
const REACH_MIN = 0.35;
/** 刺さったまま残す矢文の数 */
const NOTES_MAX = 3;

/** 押す部屋。墨龍を呼んだ後、次に呼べるまで */
const DRAGON_REST_MS = 9000;
/** 大きな判子が出ている時間 */
const SEAL_MS = 2600;

function need<T extends Element>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} がありません`);
  return el as unknown as T;
}

const stage = need<HTMLElement>("stage");
const roomEl = need<HTMLElement>("room");
const nav = need<HTMLElement>("nav");
const tag = need<HTMLElement>("tag");
const mark = need<HTMLElement>("mark");
const count = need<HTMLElement>("count");
const nin = need<HTMLButtonElement>("nin");
const key = need<HTMLElement>("key");
const fuse = need<HTMLElement>("fuse");
const wall = need<HTMLButtonElement>("wall");
const seal = need<HTMLElement>("seal");

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const fx = createFx(need<HTMLCanvasElement>("fx"), stage);
const hunt = createHunt(ROOMS.flatMap((room) => (room.rank ? [room.rank] : [])));
/** 部屋ごとの、忍者が今いる隠れ場所の番号 */
const spotAt = hunt.ranks.map(() => 0);

let current = -1;
let busy = false;
/** 隠し部屋を 1 度でも開けたか */
let unlocked = false;
let lockedKnocks = 0;
let looseKnocks = 0;
let peekTimer: ReturnType<typeof setTimeout> | undefined;
let fuseTimer: ReturnType<typeof setTimeout> | undefined;

/** 押す部屋で押した数と、連打の数。部屋を出ても、押した数は残る */
let presses = 0;
let combo = 0;
let lastPress = 0;
/** 墨龍を次に呼べる時刻 */
let dragonReadyAt = 0;
/** 知らせる部屋で放った矢文の数と、刺さったまま残っている文 */
let shots = 0;
const notes: string[] = [];
/** いま選んでいるお知らせの部品の番号と、最後に放った文 */
let toastAt = 0;
let toastText = "保存しました";
/** 弓を引き始めた時刻。引いていない時は 0 */
let pullStart = 0;
let pullFrame = 0;
let sealTimer: ReturnType<typeof setTimeout> | undefined;
/** 待つ部屋の、進み具合(0〜100)と、叩いて上がった勢い */
let load = 0;
let boost = 0;
let loadTimer: ReturnType<typeof setInterval> | undefined;
let restTimer: ReturnType<typeof setTimeout> | undefined;

/** 忍者のいる部屋の中での順番。いない部屋は -1 */
function huntIndex(index: number): number {
  if (!ROOMS[index]?.rank) return -1;
  return ROOMS.slice(0, index).filter((room) => room.rank).length;
}

function centerOf(el: Element): { x: number; y: number } {
  const a = el.getBoundingClientRect();
  const b = stage.getBoundingClientRect();
  return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
}

function replay(el: Element, name: string): void {
  el.classList.remove(name);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(name);
}

/** 忍者を、今の部屋の隠れ場所に置く。delay の後に顔を出す */
function placeNinja(delay: number): void {
  clearTimeout(peekTimer);
  const index = current;
  const at = huntIndex(index);
  const room = ROOMS[index];
  const rank = hunt.ranks[at];
  if (!room?.spots || !rank || hunt.found[at]) {
    nin.hidden = true;
    return;
  }
  const info = NINJA_RANKS[rank];
  const spot = room.spots[(spotAt[at] ?? 0) % room.spots.length];
  if (!spot) return;
  const [edge, position] = spot;
  nin.hidden = false;
  nin.tabIndex = -1;
  nin.dataset.rank = rank;
  nin.setAttribute("aria-label", `隠れている${info.label}`);
  nin.style.transition = "none";
  nin.className = `nin ${edge}`;
  nin.style.setProperty("--pos", position);
  void nin.offsetWidth;
  nin.style.transition = "";
  peekTimer = setTimeout(() => {
    if (current !== index) return;
    nin.classList.add("out");
    nin.tabIndex = 0;
    // 動きを減らす設定の時は、どの位もじっとしている
    if (info.stayMs === 0 || motion.matches) return;
    peekTimer = setTimeout(() => {
      if (current !== index) return;
      nin.classList.remove("out");
      nin.tabIndex = -1;
      peekTimer = setTimeout(() => {
        if (current !== index) return;
        spotAt[at] = nextSpot(rank, spotAt[at] ?? 0, room.spots?.length ?? 1);
        placeNinja(info.awayMs);
      }, RETREAT_MS);
    }, info.stayMs);
  }, delay);
}

function catchNinja(): void {
  const index = current;
  if (!nin.classList.contains("out")) return;
  const at = huntIndex(index);
  const rank = hunt.ranks[at];
  const result = poke(hunt, at);
  if (result === "none" || !rank) return;
  clearTimeout(peekTimer);

  const center = centerOf(nin);
  const x = Math.max(40, Math.min(stage.clientWidth - 40, center.x));
  const y = Math.max(40, Math.min(stage.clientHeight - 110, center.y));
  nin.classList.remove("out");
  nin.tabIndex = -1;
  fx.smoke(x, y);

  if (result === "kawarimi") {
    fx.log(x, y);
    fx.word(x, y - 34, "変わり身!");
    spotAt[at] = nextSpot(rank, spotAt[at] ?? 0, ROOMS[index]?.spots?.length ?? 1);
    peekTimer = setTimeout(() => {
      if (current === index) placeNinja(PEEK_AGAIN_MS);
    }, ESCAPE_MS);
    return;
  }

  fx.word(x, y - 34, `${NINJA_RANKS[rank].label}を見つけた`);
  count.textContent = `忍 ${foundCount(hunt)} / ${hunt.found.length}`;
  replay(count, "bump");
  setTimeout(() => {
    if (current === index) nin.hidden = true;
  }, 450);
  if (allFound(hunt)) {
    setTimeout(() => {
      key.textContent = "隠し部屋の鍵を手に入れた。玄関の壁が怪しい";
      replay(key, "on");
      fx.party();
      markSuspicious();
    }, 350);
  }
}

/** 鍵を持っていて、まだ開けていない間は、玄関の壁がときどき動く */
function markSuspicious(): void {
  stage.classList.toggle("sus", allFound(hunt) && !unlocked);
}

function roomCount(): number {
  return ROOMS.filter((room) => unlocked || !room.secret).length;
}

function addNavButton(index: number): void {
  const room = ROOMS[index];
  if (!room) return;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = room.label;
  button.addEventListener("click", () => go(index));
  nav.append(button);
}

function sampleFor(lab: Lab): string {
  return lab.meta.sample ?? kindInfo(lab.kind)?.sample ?? "見本の中身";
}

/** 隠し部屋の棚に、試作を並べる */
function fillShelf(shelf: HTMLElement): void {
  for (const lab of labs) {
    const card = document.createElement("section");
    card.className = "card";

    const tryIt = document.createElement("div");
    tryIt.className = "try";
    const el = document.createElement(lab.tag);
    // 見本の中身は、案を作った人が meta.json か種類の目録に書いた HTML
    el.innerHTML = sampleFor(lab);
    tryIt.append(el);

    const name = document.createElement("h3");
    name.textContent = lab.dir;
    const kind = document.createElement("span");
    kind.className = "kind";
    kind.textContent = kindLabel(lab.kind);
    name.append(" ", kind);

    const aim = document.createElement("p");
    aim.textContent = lab.meta.aim ?? "";

    card.append(tryIt, name, aim);
    shelf.append(card);
    void defineLab(lab);
  }
}

function hanko(text: string, variant: string): HTMLElement {
  const stamp = document.createElement("labs-kounoti-badge-hanko");
  stamp.setAttribute("variant", variant);
  stamp.textContent = text;
  return stamp;
}

/** 押した数と、今の位の判子を出す。判子は、今の位の 1 つだけ */
function showRanks(): void {
  const place = document.getElementById("ranks");
  const shown = document.getElementById("presses");
  if (shown) shown.textContent = String(presses);
  if (!place) return;
  const earned = RANKS.filter(([need]) => presses >= need);
  const top = earned.at(-1)?.[1] ?? "";
  if (place.dataset.rank === top) return;
  place.dataset.rank = top;
  if (!top) {
    place.replaceChildren();
    return;
  }
  place.replaceChildren(hanko(top, earned.length === RANKS.length ? "nuri" : "kaku"));
  const hint = document.getElementById("osu-hint");
  if (hint && earned.length === RANKS.length) {
    hint.textContent = `秘伝:このまま ${COMBO_MAX} 連を保つと、墨が目を覚ます`;
  }
}

/** 免許皆伝の後、連打を保つと、墨龍が出る */
function callDragon(x: number, y: number): void {
  const index = current;
  const now = performance.now();
  const master = presses >= (RANKS.at(-1)?.[0] ?? Number.POSITIVE_INFINITY);
  if (!master || combo < COMBO_MAX || now < dragonReadyAt) return;
  const called = fx.dragon(() => {
    if (current === index) showSeal("墨龍", "秘伝の忍術");
  });
  if (!called) return;
  dragonReadyAt = now + DRAGON_REST_MS;
  fx.word(x, y - 78, "秘伝の忍術!");
  replay(stage, "shake");
}

/** 押す部屋のボタンを押した。続けて押すほど墨が大きく散り、壁に染みが残る */
function press(button: HTMLElement): void {
  const now = performance.now();
  combo = now - lastPress < COMBO_MS ? Math.min(COMBO_MAX, combo + 1) : 1;
  lastPress = now;
  presses += 1;

  const at = centerOf(button);
  fx.ink(at.x, at.y + 8, 1 + combo * 0.35);
  const reach = 90 + combo * 34;
  const angle = Math.random() * Math.PI * 2;
  fx.stain(
    Math.max(30, Math.min(stage.clientWidth - 30, at.x + Math.cos(angle) * reach)),
    Math.max(90, Math.min(stage.clientHeight - 130, at.y + Math.sin(angle) * reach * 0.7)),
  );
  if (combo >= 4) fx.word(at.x + 120, at.y - 4, `${combo} 連`);

  const rank = RANKS.find(([need]) => need === presses);
  if (rank) fx.word(at.x, at.y - 46, `${rank[1]}に昇格`);
  showRanks();
  callDragon(at.x, at.y);
}

/** 画面の真ん中に、大きな判子を落とす */
function showSeal(main: string, sub: string): void {
  const strong = seal.querySelector("strong");
  const small = seal.querySelector("small");
  if (strong) strong.textContent = main;
  if (small) small.textContent = sub;
  replay(seal, "on");
  clearTimeout(sealTimer);
  sealTimer = setTimeout(() => seal.classList.remove("on"), SEAL_MS);
}

function hideSeal(): void {
  clearTimeout(sealTimer);
  seal.classList.remove("on");
}

function showNotes(): void {
  const place = document.getElementById("notes");
  if (!place) return;
  place.replaceChildren(
    ...notes.map((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }),
  );
}

/** 選んでいるお知らせの部品を、台に置き直す。名前と特徴の札も合わせる */
function showToastKind(): void {
  const choice = TOASTS[toastAt];
  const lab = choice ? findLab(choice.key) : undefined;
  const slot = document.getElementById("toast-slot");
  if (!choice || !lab || !slot) return;

  const toast = document.createElement(lab.tag);
  toast.id = "toast";
  toast.textContent = toastText;
  slot.replaceChildren(toast);

  const name = document.getElementById("toast-name");
  if (name) name.textContent = lab.dir;
  document.getElementById("toast-traits")?.replaceChildren(
    ...choice.traits.map((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }),
  );
  document.getElementById("toast-kinds")?.replaceChildren(
    ...TOASTS.map((each, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = each.label;
      button.dataset.toast = String(i);
      button.setAttribute("aria-pressed", String(i === toastAt));
      return button;
    }),
  );
}

/** 弓の引き具合(0〜1)を、絵に映す */
function setPull(pull: number): void {
  const y = 30 + pull * 18;
  document.getElementById("bow-string")?.setAttribute("points", `5,30 28,${y} 51,30`);
  const shaft = document.getElementById("bow-shaft");
  shaft?.setAttribute("y1", String(y));
  shaft?.setAttribute("y2", String(y - 26));
}

function startPull(): void {
  cancelAnimationFrame(pullFrame);
  pullStart = performance.now();
  const draw = (): void => {
    setPull(Math.min(1, (performance.now() - pullStart) / PULL_MS));
    pullFrame = requestAnimationFrame(draw);
  };
  draw();
}

/** 弓を離す。引いた分(0〜1)を返す。引いていなければ -1 */
function endPull(): number {
  cancelAnimationFrame(pullFrame);
  if (!pullStart) return -1;
  const power = Math.min(1, (performance.now() - pullStart) / PULL_MS);
  pullStart = 0;
  setPull(0);
  return power;
}

/** 矢文を放つ。引きが浅いと、手前に落ちる。文が空なら、今の文のまま放つ */
function loose(power: number): void {
  const index = current;
  const toast = document.getElementById("toast") as (HTMLElement & { show?: () => void }) | null;
  const bow = document.getElementById("bow");
  const input = document.getElementById("say-text");
  if (!toast || !bow) return;
  const from = centerOf(bow);
  const to = centerOf(toast);

  if (power < REACH_MIN) {
    const x = from.x + (to.x - from.x) * 0.5 - 70;
    const y = from.y - 6;
    fx.arrow(from.x, from.y - 14, x, y, () => {
      if (current === index) fx.word(x, y - 20, "届かない…");
    });
    return;
  }

  const said = input instanceof HTMLInputElement ? input.value.trim() : "";
  if (input instanceof HTMLInputElement) input.value = "";
  fx.arrow(from.x, from.y - 14, to.x, to.y, () => {
    if (current !== index) return;
    // 矢が飛んでいる間に部品を切り替えた時は、今の部品に届ける
    const target = document.getElementById("toast") as typeof toast;
    if (!target) return;
    if (said) toastText = said;
    target.textContent = toastText;
    target.show?.();
    shots += 1;
    notes.unshift(toastText);
    notes.length = Math.min(notes.length, NOTES_MAX);
    showNotes();
    const shown = document.getElementById("shots");
    if (shown) shown.textContent = String(shots);
  });
}

function showLoad(): void {
  const bar = document.getElementById("load");
  bar?.setAttribute("value", load.toFixed(1));
  // 勢いに合わせて、忍者の足と手裏剣を速くする
  bar?.style.setProperty("--pace", `${Math.round(420 / (1 + boost * 1.2))}ms`);
  const wait = document.getElementById("wait");
  if (wait) wait.textContent = `読み込んでいます… ${Math.floor(load)}%`;
  for (const loader of roomEl.querySelectorAll("labs-kounoti-loader-shuriken")) {
    for (const spin of loader.shadowRoot?.getAnimations() ?? []) {
      spin.updatePlaybackRate(1 + boost * 1.6);
    }
  }
}

function stopLoading(): void {
  clearInterval(loadTimer);
  clearTimeout(restTimer);
}

/** 待つ部屋の読み込みを、最初から始める。放っておいても、ゆっくり進む */
function startLoading(): void {
  stopLoading();
  load = 0;
  boost = 0;
  showLoad();
  loadTimer = setInterval(() => {
    const sec = LOAD_TICK_MS / 1000;
    boost = Math.max(0, boost - BOOST_COOL * sec);
    load = Math.min(100, load + LOAD_PER_SEC * (1 + boost * 2) * sec);
    showLoad();
    if (load >= 100) finishLoading();
  }, LOAD_TICK_MS);
}

function finishLoading(): void {
  const index = current;
  stopLoading();
  boost = 0;
  showLoad();
  // 忍者が城に着くのを待ってから、夜空に花火を上げる
  restTimer = setTimeout(
    () => {
      if (current !== index) return;
      const wait = document.getElementById("wait");
      if (wait) wait.textContent = "読み込みました";
      fx.fireworks();
      showSeal("見参", "読み込み完了");
      restTimer = setTimeout(() => {
        if (current === index) startLoading();
      }, LOAD_REST_MS);
    },
    motion.matches ? 0 : ARRIVE_MS,
  );
}

/** 手裏剣を叩いて、急がせる */
function hurry(button: HTMLElement): void {
  if (load >= 100) return;
  boost = Math.min(BOOST_MAX, boost + 0.7);
  load = Math.min(100, load + HURRY_STEP);
  replay(button, "hit");
  const at = centerOf(button);
  fx.ink(at.x, at.y, 0.5);
  showLoad();
  if (load >= 100) finishLoading();
}

/** 壁を叩く。鍵があれば、3 回目で回る */
function knock(x: number, y: number): void {
  if (current !== 0 || busy) return;
  replay(mark, "rattle");
  if (!allFound(hunt)) {
    const word = LOCKED_WORDS[Math.min(lockedKnocks, LOCKED_WORDS.length - 1)];
    lockedKnocks += 1;
    if (word) fx.word(x, y - 24, word);
    return;
  }
  const word = LOOSE_WORDS[looseKnocks];
  looseKnocks += 1;
  if (word) {
    fx.word(x, y - 24, word);
    return;
  }
  openSecret();
}

function openSecret(): void {
  const index = ROOMS.findIndex((room) => room.secret);
  if (index < 0) return;
  if (!unlocked) {
    unlocked = true;
    addNavButton(index);
    markSuspicious();
  }
  flip(index);
}

/** どんでん返し。壁ごと回って、裏の部屋が出る */
function flip(index: number): void {
  if (motion.matches) {
    render(index);
    return;
  }
  busy = true;
  const turn = (deg: number): string => `perspective(1600px) rotateY(${deg}deg)`;
  const away = stage.animate([{ transform: turn(0) }, { transform: turn(90) }], {
    duration: 380,
    easing: "cubic-bezier(0.6, 0, 0.9, 0.4)",
  });
  away.addEventListener("finish", () => {
    render(index);
    const back = stage.animate([{ transform: turn(-90) }, { transform: turn(0) }], {
      duration: 560,
      easing: "cubic-bezier(0.2, 1.3, 0.4, 1)",
    });
    back.addEventListener("finish", () => {
      busy = false;
    });
  });
}

function setFuse(value: number): void {
  clearTimeout(fuseTimer);
  fuse.setAttribute("value", String(value));
}

function render(index: number): void {
  const room = ROOMS[index];
  const template = document.getElementById(`room-${room?.id}`);
  if (!room || !(template instanceof HTMLTemplateElement)) return;
  const first = current === -1;
  current = index;

  stage.classList.toggle("dark", room.dark);
  stage.classList.toggle("first", first);
  stage.dataset.room = room.id;
  tag.textContent = `0${index + 1} / 0${roomCount()} ${room.label}`;
  mark.textContent = room.mark;

  roomEl.classList.remove("show");
  roomEl.replaceChildren(template.content.cloneNode(true));
  void roomEl.offsetWidth;
  roomEl.classList.add("show");

  Array.from(nav.children).forEach((button, i) => {
    button.toggleAttribute("aria-current", i === index);
  });

  const shelf = document.getElementById("shelf");
  if (shelf) fillShelf(shelf);

  const atEntrance = index === 0;
  wall.hidden = !atEntrance;
  fx.wipe();
  fx.ambient(room.ambient);

  stopLoading();
  hideSeal();
  endPull();
  showNotes();
  if (room.id === "shiraseru") showToastKind();
  combo = 0;
  if (room.id === "osu") showRanks();
  if (room.id === "matsu") startLoading();
  const shown = document.getElementById("shots");
  if (shown) shown.textContent = String(shots);

  if (atEntrance) {
    setFuse(0);
    fuseTimer = setTimeout(() => setFuse(FUSE_HINT), first ? FUSE_HINT_MS : 600);
  } else {
    setFuse(Math.min(index, Number(fuse.getAttribute("max"))));
  }
  placeNinja(PEEK_MS);
}

function go(index: number): void {
  if (busy || index === current || index < 0 || index >= roomCount()) return;
  if (motion.matches) {
    render(index);
    return;
  }
  busy = true;
  fx.brush(
    () => render(index),
    () => {
      setTimeout(() => {
        busy = false;
      }, SETTLE_MS);
    },
  );
}

/** 導入のコマンドを写し、判子を落とす */
function copyCommand(button: HTMLElement): void {
  const text = button.querySelector("code")?.textContent ?? "";
  navigator.clipboard?.writeText(text).catch(() => {});
  const place = document.getElementById("stamp");
  if (!place) return;
  const stamp = hanko("写した", "maru");
  place.replaceChildren(stamp);
  setTimeout(() => {
    if (stamp.isConnected) stamp.remove();
  }, 2200);
}

/** 押した所が、押せる物の上かどうか */
function onControl(event: Event): boolean {
  return event.composedPath().some((node) => {
    if (!(node instanceof HTMLElement)) return false;
    return node.matches("button, a, code, input, [data-ui]") || node.localName.includes("-");
  });
}

for (const [index, room] of ROOMS.entries()) {
  if (!room.secret) addNavButton(index);
}

wall.addEventListener("click", (event) => {
  if (busy) return;
  // キーボードで押した時は、壁の真ん中を叩く
  const box = stage.getBoundingClientRect();
  const at =
    event.detail === 0
      ? centerOf(wall)
      : { x: event.clientX - box.left, y: event.clientY - box.top };
  fx.throwStar(at.x, at.y, () => knock(at.x, at.y));
});

roomEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const door = target.closest<HTMLElement>("[data-go]");
  if (door) {
    go(Number(door.dataset.go));
    return;
  }
  const ink = target.closest<HTMLElement>('[data-act="ink"]');
  if (ink) {
    press(ink);
    return;
  }
  const hurried = target.closest<HTMLElement>('[data-act="hurry"]');
  if (hurried) {
    hurry(hurried);
    return;
  }
  const kind = target.closest<HTMLElement>("[data-toast]");
  if (kind) {
    toastAt = Number(kind.dataset.toast);
    showToastKind();
    return;
  }
  const chip = target.closest<HTMLElement>("[data-say]");
  const input = document.getElementById("say-text");
  if (chip && input instanceof HTMLInputElement) {
    input.value = chip.dataset.say ?? "";
    return;
  }
  // キーボードで弓を押した時は、引き切った強さで放つ
  if (target.closest("#bow") && event.detail === 0) {
    loose(1);
    return;
  }
  const copy = target.closest<HTMLElement>("#copy");
  if (copy) copyCommand(copy);
});

roomEl.addEventListener("submit", (event) => {
  event.preventDefault();
  loose(1);
});

roomEl.addEventListener("pointerdown", (event) => {
  const bow = event.target instanceof Element ? event.target.closest<HTMLElement>("#bow") : null;
  if (!bow) return;
  // 指が弓の外へ出ても、離した事を受け取れるようにする
  if (event.isTrusted) bow.setPointerCapture(event.pointerId);
  startPull();
});
roomEl.addEventListener("pointerup", () => {
  const power = endPull();
  if (power >= 0) loose(power);
});
roomEl.addEventListener("pointercancel", endPull);

nin.addEventListener("click", catchNinja);

stage.addEventListener("click", (event) => {
  if (busy || onControl(event)) return;
  const box = stage.getBoundingClientRect();
  fx.throwStar(event.clientX - box.left, event.clientY - box.top);
});

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || motion.matches) return;
  const box = stage.getBoundingClientRect();
  stage.style.setProperty("--px", ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
  stage.style.setProperty("--py", ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
});
stage.addEventListener("pointerleave", () => {
  stage.style.setProperty("--px", "0");
  stage.style.setProperty("--py", "0");
});

document.addEventListener("keydown", (event) => {
  // 部品の中で矢印キーを使っている時は、部屋を替えない
  const inPart = event.composedPath().some((node) => {
    return node instanceof HTMLElement && node.matches("[data-ui], input, select, textarea");
  });
  if (inPart) return;
  if (event.key === "ArrowRight") go(current + 1);
  if (event.key === "ArrowLeft") go(current - 1);
});

for (const el of document.querySelectorAll(".fusuma")) {
  el.addEventListener("animationend", () => el.remove());
}

await Promise.all(
  PARTS.map(async (partKey) => {
    const lab = findLab(partKey);
    if (lab) await defineLab(lab);
  }),
);

render(0);
stage.classList.add("open");
