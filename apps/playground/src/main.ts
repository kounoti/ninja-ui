import { kinds as catalog, kindLabel } from "@ninja-ui/labs/kinds";
import { labs, labsByKind } from "@ninja-ui/labs/registry";
import {
  parseState,
  picksToParams,
  resolvePicks,
  type State,
  serializeState,
  type View,
  type Width,
} from "./state";

/**
 * 確認環境の外枠。タブ・幅・案の選択を受け、iframe の行き先を決める。
 * 部品そのものは iframe の中(frame.ts)で動く。
 */

const BEFORE_URL = "/before-site/index.html";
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

const state: State = parseState(location.search);
state.picks = resolvePicks(state.picks, swappable);
if (!state.kind || !kinds.includes(state.kind)) {
  // 最初に開く種類は、案がある物を優先する
  state.kind = kinds.find((kind) => byKind.has(kind)) ?? kinds[0] ?? null;
}

const stage = document.querySelector("#stage") as HTMLElement;
const picksBar = document.querySelector("#picks") as HTMLElement;

function afterUrl(): string {
  const params = new URLSearchParams();
  for (const pick of picksToParams(state.picks)) params.append("pick", pick);
  return `/frame.html?${params.toString()}`;
}

function compareUrl(): string {
  const params = new URLSearchParams({ mode: "compare" });
  if (state.kind) params.set("kind", state.kind);
  return `/frame.html?${params.toString()}`;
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
    return;
  }

  if (state.view === "before") {
    picksBar.textContent = "部品を載せ替える前の、元のページです。";
    return;
  }

  for (const [kind, keys] of Object.entries(swappable)) {
    picksBar.append(
      select(
        kindLabel(kind),
        [{ value: "", text: "元のまま" }, ...keys.map((key) => ({ value: key, text: key }))],
        state.picks[kind] ?? "",
        (value) => {
          state.picks[kind] = value || null;
          render();
        },
      ),
    );
  }
  const note = document.createElement("p");
  note.className = "applied";
  note.id = "applied";
  picksBar.append(note);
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
  const note = document.querySelector("#applied");
  if (!note) return;
  const applied = event.data.applied as {
    key: string;
    selector: string;
    count: number;
  }[];
  note.textContent =
    applied.length === 0
      ? "載せ替えなし"
      : applied
          .map(
            (a) =>
              `${a.key} → ${a.selector}(${a.count} か所${a.count === 0 ? "。セレクタに当たる要素がありません" : ""})`,
          )
          .join(" ／ ");
});

render();
