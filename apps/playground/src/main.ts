import { kinds as catalog, kindInfo, kindLabel } from "@ninja-ui/labs/kinds";
import { labs, labsByKind } from "@ninja-ui/labs/registry";
import {
  joinPick,
  type PreviewFont,
  parseState,
  picksToParams,
  resolvePicks,
  type State,
  serializeState,
  splitPick,
  type View,
  type Width,
} from "./state";

/**
 * 確認環境の外枠。タブ・幅・案の選択を受け、iframe の行き先を決める。
 * 部品そのものは iframe の中(frame.ts)で動く。
 */

// 行き先は、このページから見た相対の場所で書く。
// GitHub Pages では /ninja-ui/ の下で配るので、/ から書くと届かない。
const BEFORE_URL = "before-site/index.html";
const WIDTH_PX: Record<Width, number | null> = {
  full: null,
  pc: 1280,
  tablet: 768,
  phone: 390,
};

const byKind = labsByKind();
// 目録にある種類は、案がまだ無くても並べる(何が作られていないかが分かる)。
// 目録に無い種類の案は、その後ろに足す。
const kinds = [
  ...catalog.map((item) => item.kind),
  ...[...byKind.keys()].filter((kind) => !catalog.some((item) => item.kind === kind)).sort(),
];

/** 載せ替え先(replaces)を持つ案だけが、アフターの選択肢になる */
const swappable: Record<string, string[]> = {};
for (const [kind, list] of byKind) {
  const keys = list.filter((lab) => lab.meta.replaces).map((lab) => lab.key);
  if (keys.length > 0) swappable[kind] = keys;
}

/** 案 → 見た目違い(variant)の名前。先頭が既定 */
const variantNames: Record<string, string[]> = {};
for (const lab of labs) {
  if (lab.variants.length > 0) variantNames[lab.key] = lab.variants.map((v) => v.name);
}

const state: State = parseState(location.search);
state.picks = resolvePicks(state.picks, swappable, variantNames);
if (!state.kind || !kinds.includes(state.kind)) {
  // 最初に開く種類は、案がある物を優先する
  state.kind = kinds.find((kind) => byKind.has(kind)) ?? kinds[0] ?? null;
}

const stage = document.querySelector("#stage") as HTMLElement;
const picksBar = document.querySelector("#picks") as HTMLElement;

function afterUrl(): string {
  const params = new URLSearchParams();
  params.set("font", state.font);
  for (const pick of picksToParams(state.picks)) params.append("pick", pick);
  return `frame.html?${params.toString()}`;
}

function compareUrl(): string {
  const params = new URLSearchParams({ mode: "compare" });
  if (state.kind) params.set("kind", state.kind);
  return `frame.html?${params.toString()}`;
}

function pane(label: string, src: string): HTMLElement {
  const wrap = document.createElement("section");
  wrap.className = "pane";

  const caption = document.createElement("h2");
  caption.textContent = label;

  const viewport = document.createElement("div");
  viewport.className = "viewport";
  const px = WIDTH_PX[state.width];
  if (px) viewport.style.inlineSize = `${px}px`;

  const frame = document.createElement("iframe");
  frame.title = label;
  frame.src = src;
  viewport.append(frame);

  wrap.append(caption, viewport);
  return wrap;
}

function select(
  label: string,
  options: { value: string; text: string }[],
  current: string,
  onChange: (value: string) => void,
): HTMLElement {
  const wrap = document.createElement("label");
  wrap.className = "pick";
  const name = document.createElement("span");
  name.textContent = label;
  const el = document.createElement("select");
  for (const option of options) {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.text;
    item.selected = option.value === current;
    el.append(item);
  }
  el.addEventListener("change", () => onChange(el.value));
  wrap.append(name, el);
  return wrap;
}

function renderPicks(): void {
  picksBar.replaceChildren();

  if (state.view !== "compare" && labs.length === 0) {
    picksBar.textContent = "案がまだありません。pnpm new:lab button <案の名前> で作れます。";
    return;
  }

  if (state.view === "compare") {
    picksBar.append(
      select(
        "種類",
        kinds.map((kind) => ({
          value: kind,
          text: `${kindLabel(kind)}(${byKind.get(kind)?.length ?? 0} 案)`,
        })),
        state.kind ?? "",
        (value) => {
          state.kind = value;
          render();
        },
      ),
    );
    // 種類の名前だけでは何の部品か分からない人のために、説明を横に出す
    const about = state.kind ? kindInfo(state.kind)?.about : undefined;
    if (about) picksBar.append(el("p", "kind-about", about));
    return;
  }

  if (state.view === "before") {
    picksBar.textContent = "部品を載せ替える前の、元のページです。";
    return;
  }

  renderPanel();
  renderSummary();
  if (state.view === "after" || state.view === "split") {
    picksBar.prepend(
      select(
        "アフターのフォント",
        [
          { value: "yuji-boku", text: "Yuji Boku(筆文字)" },
          { value: "kaisei-decol", text: "Kaisei Decol(和風)" },
          { value: "reggae-one", text: "Reggae One(手描き)" },
          { value: "dotgothic16", text: "DotGothic16(ゲーム風)" },
          { value: "none", text: "なし(元のフォント)" },
        ],
        state.font,
        (value) => setFont(value as PreviewFont),
      ),
    );
  }
}

interface Applied {
  key: string;
  selector: string;
  count: number;
}

/** iframe の中から届いた「どの案を、何か所に当てたか」 */
let applied: Applied[] = [];
/** 案を選ぶダイアログ。開いている間に見ている種類は、URL には持たない */
let picker: HTMLDialogElement | null = null;
let pickerKind: string | null = null;

const CHIP_MAX = 3;
const swapKinds = Object.keys(swappable);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

/** `kounoti/card-katamuki` → `card-katamuki`。持ち主は別の欄に出すので、短い名前で足りる */
function shortName(key: string): string {
  return key.split("/")[1] ?? key;
}

/** 選択の短い名前。見た目違いを選んでいる時は、後ろに添える: `button-wood(carved)` */
function pickName(pick: string): string {
  const { key, variant } = splitPick(pick);
  return variant ? `${shortName(key)}(${variant})` : shortName(key);
}

/** その種類で、いま選んでいる案の名前(見た目違いは含めない) */
function pickedKey(kind: string): string | null {
  const pick = state.picks[kind];
  return pick ? splitPick(pick).key : null;
}

function hitFor(kind: string): Applied | undefined {
  return applied.find((a) => a.key === pickedKey(kind));
}

function openPicker(kind?: string): void {
  if (!picker) return;
  pickerKind = kind ?? pickerKind ?? swapKinds[0] ?? null;
  renderDetail();
  updateKindList();
  if (!picker.open) picker.showModal();
  picker.querySelector<HTMLElement>('.kind[aria-current="true"]')?.scrollIntoView({
    block: "nearest",
  });
}

/** 案を替える。ダイアログは開いたままにして、後ろのページと要約だけを更新する */
function setPick(kind: string, pick: string | null): void {
  state.picks[kind] = pick;
  afterChange();
  syncOptions();
}

/** 右側の丸印を、いまの選択に合わせる(作り直さないのは、焦点を動かさないため) */
function syncOptions(): void {
  const pick = pickerKind ? (state.picks[pickerKind] ?? "") : "";
  const { key, variant } = splitPick(pick);
  for (const radio of picker?.querySelectorAll<HTMLInputElement>(".options input") ?? []) {
    const own = radio.dataset.key ?? "";
    if (radio.dataset.variant === undefined) {
      radio.checked = own === key;
    } else {
      // 見た目の丸印。案が選ばれていない間は、既定の見た目に印を付けておく
      const current = own === key ? (variant ?? variantNames[own]?.[0]) : variantNames[own]?.[0];
      radio.checked = radio.dataset.variant === current;
    }
  }
  for (const group of picker?.querySelectorAll<HTMLElement>(".variant-options") ?? []) {
    group.classList.toggle("idle", group.dataset.key !== key);
  }
}

function setAll(on: boolean): void {
  for (const [kind, keys] of Object.entries(swappable)) {
    state.picks[kind] = on ? (state.picks[kind] ?? keys[0] ?? null) : null;
  }
  afterChange();
  renderDetail();
}

function afterChange(): void {
  applied = [];
  history.replaceState(null, "", serializeState(state));
  renderStage();
  renderSummary();
}

function setFont(font: PreviewFont): void {
  state.font = font;
  history.replaceState(null, "", serializeState(state));
  renderStage();
}

/**
 * 案の選択。種類が増えても場所を取らないよう、画面の上には 1 行の要約だけを出す。
 * 選ぶのはダイアログの中。左で種類を選び、右でその種類の案を選ぶ。
 */
function renderPanel(): void {
  const toggle = button("部品の案を選ぶ", "picks-toggle", () => openPicker());
  toggle.setAttribute("aria-haspopup", "dialog");

  const summary = el("p", "summary");
  summary.id = "summary";
  summary.setAttribute("role", "status");

  const chips = el("div", "chips");
  chips.id = "chips";

  const dialog = el("dialog", "picker");
  dialog.setAttribute("aria-labelledby", "picker-title");
  picker = dialog;

  const title = el("h2", "picker-title", "部品の案を選ぶ");
  title.id = "picker-title";
  const close = button("閉じる", "picker-button", () => dialog.close());

  const filter = el("input", "picker-filter");
  filter.type = "search";
  filter.placeholder = "種類や案の名前で絞り込む";
  filter.setAttribute("aria-label", "種類や案の名前で絞り込む");

  const head = el("header", "picker-head");
  const tools = el("div", "picker-tools");
  tools.append(
    filter,
    button("すべて載せる", "picker-button", () => setAll(true)),
    button("すべて元のまま", "picker-button", () => setAll(false)),
  );
  head.append(title, close, tools);

  const list = el("nav", "kind-list");
  list.setAttribute("aria-label", "種類");
  for (const kind of swapKinds) {
    const item = button("", "kind", () => {
      pickerKind = kind;
      renderDetail();
      updateKindList();
    });
    item.dataset.kind = kind;
    item.dataset.search =
      `${kindLabel(kind)} ${kind} ${(swappable[kind] ?? []).map((key) => `${key} ${(variantNames[key] ?? []).join(" ")}`).join(" ")}`.toLowerCase();
    item.append(el("span", "kind-name", kindLabel(kind)), el("span", "kind-pick"));
    const about = kindInfo(kind)?.about;
    if (about) {
      item.dataset.about = about;
      item.setAttribute("aria-description", about);
    }
    list.append(item);
  }

  // 種類にカーソルを乗せるか、キーボードで移ると、「どういう部品か」が吹き出しで出る
  const tip = el("div", "kind-tip");
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  const hideTip = (): void => {
    clearTimeout(tipTimer);
    tip.hidden = true;
  };
  const showTip = (item: HTMLElement, wait: number): void => {
    clearTimeout(tipTimer);
    const about = item.dataset.about;
    if (!about) return;
    tipTimer = setTimeout(() => {
      tip.replaceChildren(
        el("strong", "", item.querySelector(".kind-name")?.textContent ?? ""),
        el("span", "", about),
      );
      tip.hidden = false;
      const rect = item.getBoundingClientRect();
      const frame = dialog.getBoundingClientRect();
      // 右に置けるなら右。狭い窓では、項目の下に置く
      const side = rect.right + 8 + tip.offsetWidth <= frame.right - 8;
      tip.style.left = `${(side ? rect.right + 8 : rect.left + 8) - frame.left}px`;
      tip.style.top = `${(side ? rect.top : rect.bottom + 4) - frame.top}px`;
    }, wait);
  };
  list.addEventListener("pointerover", (event) => {
    const item = (event.target as Element).closest<HTMLElement>(".kind");
    if (item && event.pointerType === "mouse") showTip(item, 250);
  });
  list.addEventListener("pointerleave", hideTip);
  list.addEventListener("focusin", (event) => {
    const item = event.target as HTMLElement;
    if (item.matches(".kind:focus-visible")) showTip(item, 0);
  });
  list.addEventListener("focusout", hideTip);
  list.addEventListener("scroll", hideTip);
  list.addEventListener("click", hideTip);
  const empty = el("p", "kind-empty", "当てはまる種類がありません。");
  empty.hidden = true;
  list.append(empty);

  filter.addEventListener("input", () => {
    const query = filter.value.trim().toLowerCase();
    let shown = 0;
    for (const item of list.querySelectorAll<HTMLElement>(".kind")) {
      item.hidden = !(item.dataset.search ?? "").includes(query);
      if (!item.hidden) shown += 1;
    }
    empty.hidden = shown > 0;
  });
  // 種類の並びは、上下の矢印でも動ける
  list.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = Array.from(list.querySelectorAll<HTMLElement>(".kind:not([hidden])"));
    const next =
      items[
        items.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1)
      ];
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.click();
  });

  const detail = el("section", "kind-detail");
  detail.id = "kind-detail";

  const body = el("div", "picker-body");
  body.append(list, detail);
  dialog.append(head, body, tip);
  // 閉じたら、絞り込みを戻す。次に開いた時に、種類が欠けて見えないようにする
  dialog.addEventListener("close", () => {
    filter.value = "";
    filter.dispatchEvent(new Event("input"));
  });
  // ダイアログの外(薄暗い所)を押したら閉じる
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  picksBar.append(toggle, summary, chips, dialog);
}

/** 右側。見ている種類の案を、説明つきで並べる */
function renderDetail(): void {
  const detail = picker?.querySelector<HTMLElement>("#kind-detail");
  const kind = pickerKind;
  if (!detail || !kind) return;

  const title = el("h3", "detail-title", kindLabel(kind));
  const info = kindInfo(kind);
  // どういう部品で、このサイトのどこにあるか。名前を知らなくても選べるようにする
  const about = el("dl", "detail-about");
  if (info?.about) about.append(el("dt", "", "どういう部品か"), el("dd", "", info.about));
  if (info?.where) about.append(el("dt", "", "このサイトでは"), el("dd", "", info.where));
  const note = el("p", "detail-note");
  note.id = "detail-note";

  const options = el("fieldset", "options");
  options.append(el("legend", "visually-hidden", `${kindLabel(kind)}の案`));
  const option = (value: string, name: string, sub: string): void => {
    const row = el("label", "option");
    const radio = el("input", "");
    radio.type = "radio";
    radio.name = "pick";
    radio.value = value;
    radio.dataset.key = value;
    radio.addEventListener("change", () => setPick(kind, value || null));
    const text = el("span", "option-text");
    text.append(el("strong", "option-name", name), el("span", "option-sub", sub));
    row.append(radio, text);
    options.append(row);
  };
  option("", "元のまま", "載せ替えずに、元のページの部品を見せる");
  for (const lab of byKind.get(kind) ?? []) {
    if (!lab.meta.replaces) continue;
    const looks = lab.variants.length > 0 ? ` ・ 見た目 ${lab.variants.length} つ` : "";
    option(
      lab.key,
      shortName(lab.key),
      `${lab.user}${lab.meta.aim ? ` ・ ${lab.meta.aim}` : ""}${looks}`,
    );
    if (lab.variants.length === 0) continue;

    // 見た目違いは、案の下に 1 段下げて並べる。選ぶと、その案ごと選ばれる
    const group = el("fieldset", "variant-options");
    group.dataset.key = lab.key;
    group.append(el("legend", "", "見た目"));
    lab.variants.forEach((variant, index) => {
      const row = el("label", "variant-option");
      const radio = el("input", "");
      radio.type = "radio";
      radio.name = `variant:${lab.key}`;
      radio.dataset.key = lab.key;
      radio.dataset.variant = variant.name;
      // 先頭は既定の見た目なので、URL には書かない
      radio.addEventListener("change", () =>
        setPick(kind, joinPick(lab.key, index === 0 ? null : variant.name)),
      );
      const text = el("span", "option-text");
      text.append(
        el("strong", "option-name", index === 0 ? `${variant.name}(既定)` : variant.name),
      );
      if (variant.aim) text.append(el("span", "option-sub", variant.aim));
      row.append(radio, text);
      group.append(row);
    });
    options.append(group);
  }

  const compare = button("この種類の案を触り比べる", "picker-button", () => {
    picker?.close();
    state.view = "compare";
    state.kind = kind;
    render();
  });

  detail.replaceChildren(title, about, note, options, compare);
  syncOptions();
  updateDetailNote();
}

function updateDetailNote(): void {
  const note = picker?.querySelector<HTMLElement>("#detail-note");
  if (!note || !pickerKind) return;
  const hit = hitFor(pickerKind);
  note.classList.toggle("warn", hit?.count === 0);
  if (!state.picks[pickerKind]) note.textContent = "いまは、元のままです。";
  else if (!hit) note.textContent = "載せ替えています…";
  else if (hit.count === 0)
    note.textContent = `${hit.selector} に当たる要素がありません(0 か所)。meta.json の replaces を見直してください。`;
  else note.textContent = `${hit.selector} の ${hit.count} か所に載せています。`;
}

/** 左側。作り直さず、文字と印だけを更新する(焦点を動かさないため) */
function updateKindList(): void {
  for (const item of picker?.querySelectorAll<HTMLElement>(".kind") ?? []) {
    const kind = item.dataset.kind ?? "";
    const key = state.picks[kind];
    const count = swappable[kind]?.length ?? 0;
    const pick = item.querySelector(".kind-pick");
    if (pick)
      pick.textContent = `${key ? pickName(key) : "元のまま"}${count > 1 ? ` ・ ${count} 案` : ""}`;
    item.classList.toggle("off", !key);
    item.classList.toggle("warn", hitFor(kind)?.count === 0);
    item.setAttribute("aria-current", String(kind === pickerKind));
  }
}

/** 1 行の要約と、気にしてほしい所(外している種類、当たらなかった案)の札を更新する */
function renderSummary(): void {
  const summary = picksBar.querySelector("#summary");
  const chips = picksBar.querySelector("#chips");
  if (!summary || !chips) return;

  const off = swapKinds.filter((kind) => !state.picks[kind]);
  const places = applied.reduce((sum, a) => sum + a.count, 0);
  const missed = applied.filter((a) => a.count === 0);
  summary.textContent =
    off.length === swapKinds.length
      ? "すべて元のままです"
      : `${swapKinds.length - off.length} / ${swapKinds.length} 種類を載せ替え中(${places} か所)`;

  chips.replaceChildren();
  for (const a of missed.slice(0, CHIP_MAX)) {
    const kind = swapKinds.find((k) => pickedKey(k) === a.key);
    const chip = button(`${shortName(a.key)}: 0 か所`, "chip warn", () => openPicker(kind));
    chip.title = `${a.selector} に当たる要素がありません。押すと、案の選択を開きます`;
    chips.append(chip);
  }
  for (const kind of off.slice(0, CHIP_MAX)) {
    const chip = button(`${kindLabel(kind)}: 元のまま`, "chip", () => openPicker(kind));
    chip.title = "押すと、この種類の案の選択を開きます";
    chips.append(chip);
  }
  const rest = Math.max(0, missed.length - CHIP_MAX) + Math.max(0, off.length - CHIP_MAX);
  if (rest > 0) chips.append(button(`ほか ${rest} 件`, "chip", () => openPicker()));

  updateKindList();
  updateDetailNote();
}

function renderStage(): void {
  stage.dataset.view = state.view;
  const views: Record<View, () => HTMLElement[]> = {
    before: () => [pane("ビフォー", BEFORE_URL)],
    after: () => [pane("アフター", afterUrl())],
    split: () => [pane("ビフォー", BEFORE_URL), pane("アフター", afterUrl())],
    compare: () => [pane(`触り比べ: ${state.kind ? kindLabel(state.kind) : ""}`, compareUrl())],
  };
  stage.replaceChildren(...views[state.view]());
}

function renderBar(): void {
  for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.view === state.view));
  }
  for (const button of document.querySelectorAll<HTMLElement>("[data-width]")) {
    button.setAttribute("aria-pressed", String(button.dataset.width === state.width));
  }
}

function render(): void {
  history.replaceState(null, "", serializeState(state));
  renderBar();
  renderPicks();
  renderStage();
}

for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) {
  tab.addEventListener("click", () => {
    state.view = tab.dataset.view as View;
    render();
  });
}

for (const button of document.querySelectorAll<HTMLElement>("[data-width]")) {
  button.addEventListener("click", () => {
    state.width = button.dataset.width as Width;
    render();
  });
}

// iframe の中から「どの案を、何か所に当てたか」が届く
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin) return;
  if (event.data?.type !== "ninja:applied") return;
  applied = event.data.applied as Applied[];
  renderSummary();
});

render();
