import { kindInfo, kindLabel } from "@ninja-ui/labs/kinds";
import { defineLab, findLab, type Lab, labs } from "@ninja-ui/labs/registry";
import { createFx } from "./fx";
import { allFound, createHunt, foundCount, poke } from "./hunt";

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
  /** 最初の隠れ場所と、変わり身で逃げた先。忍者のいない部屋には無い */
  spots?: [Spot, Spot];
  /** 仕掛けを解くまで、札にも数にも出さない部屋 */
  secret?: boolean;
}

const ROOMS: Room[] = [
  { id: "genkan", label: "玄関", mark: "絡繰", dark: false },
  {
    id: "osu",
    label: "押す部屋",
    mark: "押",
    dark: false,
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
    spots: [
      ["right", "52%"],
      ["top", "22%"],
    ],
  },
  {
    id: "matsu",
    label: "待つ部屋",
    mark: "待",
    dark: false,
    spots: [
      ["bottom", "11%"],
      ["right", "30%"],
    ],
  },
  { id: "kakushi", label: "隠し部屋", mark: "隠", dark: true, secret: true },
];

/** 鍵が無い時に、壁を叩くと出る字。叩くたびに次へ進む */
const LOCKED_WORDS = ["びくともしない", "鍵がかかっている", "だから、鍵が要る"];
/** 鍵がある時に、壁を叩くと出る字。言い切ると、壁が回る */
const LOOSE_WORDS = ["カタッ", "ガタガタ…"];

const PARTS = [
  "kounoti/button-shizumu",
  "kounoti/toast-yabumi",
  "kounoti/loader-shuriken",
  "kounoti/badge-hanko",
  "kounoti/progress-doukasen",
];

/** 部屋に入ってから、忍者が顔を出すまで */
const PEEK_MS = 1400;
/** 変わり身の後、逃げた先へ移るまで */
const ESCAPE_MS = 650;
/** 逃げた先で、顔を出すまで */
const PEEK_AGAIN_MS = 500;
/** 刷毛が通り過ぎた後、次の操作を受け付けるまで */
const SETTLE_MS = 150;
/** 玄関で、導火線が燃え始めるまで */
const FUSE_HINT_MS = 1900;
/** 玄関で見せる、導火線の少しだけ燃えた量 */
const FUSE_HINT = 0.4;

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

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const fx = createFx(need<HTMLCanvasElement>("fx"), stage);
const hunt = createHunt(ROOMS.filter((room) => room.spots).length);

let current = -1;
let busy = false;
/** 隠し部屋を 1 度でも開けたか */
let unlocked = false;
let lockedKnocks = 0;
let looseKnocks = 0;
let peekTimer: ReturnType<typeof setTimeout> | undefined;
let fuseTimer: ReturnType<typeof setTimeout> | undefined;

/** 忍者のいる部屋の中での順番。いない部屋は -1 */
function huntIndex(index: number): number {
  if (!ROOMS[index]?.spots) return -1;
  return ROOMS.slice(0, index).filter((room) => room.spots).length;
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
  const state = hunt.states[huntIndex(index)];
  const spots = ROOMS[index]?.spots;
  if (!spots || !state || state === "found") {
    nin.hidden = true;
    return;
  }
  const [edge, position] = spots[state === "escaped" ? 1 : 0];
  nin.hidden = false;
  nin.tabIndex = -1;
  nin.style.transition = "none";
  nin.className = `nin ${edge}`;
  nin.style.setProperty("--pos", position);
  void nin.offsetWidth;
  nin.style.transition = "";
  peekTimer = setTimeout(() => {
    if (current !== index) return;
    nin.classList.add("out");
    nin.tabIndex = 0;
  }, delay);
}

function catchNinja(): void {
  const index = current;
  if (!nin.classList.contains("out")) return;
  const result = poke(hunt, huntIndex(index));
  if (result === "none") return;

  const at = centerOf(nin);
  const x = Math.max(40, Math.min(stage.clientWidth - 40, at.x));
  const y = Math.max(40, Math.min(stage.clientHeight - 110, at.y));
  nin.classList.remove("out");
  nin.tabIndex = -1;
  fx.smoke(x, y);

  if (result === "kawarimi") {
    fx.log(x, y);
    fx.word(x, y - 34, "変わり身!");
    setTimeout(() => {
      if (current === index) placeNinja(PEEK_AGAIN_MS);
    }, ESCAPE_MS);
    return;
  }

  fx.word(x, y - 34, "見つけた");
  count.textContent = `忍 ${foundCount(hunt)} / ${hunt.states.length}`;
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
  fx.leaves(atEntrance);
  fx.redraw();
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
  const stamp = document.createElement("labs-kounoti-badge-hanko");
  stamp.setAttribute("variant", "maru");
  stamp.textContent = "写した";
  place.replaceChildren(stamp);
  setTimeout(() => {
    if (stamp.isConnected) stamp.remove();
  }, 2200);
}

/** 押した所が、押せる物の上かどうか */
function onControl(event: Event): boolean {
  return event.composedPath().some((node) => {
    if (!(node instanceof HTMLElement)) return false;
    return node.matches("button, a, code, [data-ui]") || node.localName.includes("-");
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
    const at = centerOf(ink);
    fx.ink(at.x, at.y + 8);
    return;
  }
  const copy = target.closest<HTMLElement>("#copy");
  if (copy) copyCommand(copy);
});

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
