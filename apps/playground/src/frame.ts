import type { Lab } from "@ninja-ui/labs/registry";
import { defineLab, findLab, labsByKind } from "@ninja-ui/labs/registry";
import compareCss from "./compare.css?inline";
import { sampleFor } from "./samples";
import { FONTS, type PreviewFont, splitPick } from "./state";
import { applySwap } from "./swap";

/**
 * iframe の中で動く側。
 *
 *   /frame.html?pick=button:kounoti/button-shizumu  … ビフォーのページを読み込み、部品を載せ替える
 *   /frame.html?mode=compare&kind=button            … 同じ種類の案を並べる
 *
 * カスタム要素の登録は窓(iframe)ごとに別なので、登録と載せ替えはこの中で行う。
 */

// このページから見た相対の場所(GitHub Pages では / の直下で配らない)
const BEFORE_URL = "before-site/index.html";

const params = new URLSearchParams(location.search);

if (params.get("mode") === "compare") {
  await renderCompare(params.get("kind"));
} else {
  const requestedFont = params.get("font");
  const font = FONTS.includes(requestedFont as PreviewFont)
    ? (requestedFont as PreviewFont)
    : "yuji-boku";
  await renderSite(params.getAll("pick"), font);
}

/** 親の画面に結果を知らせる(どの案を、何か所に当てたか) */
function report(applied: { key: string; selector: string; count: number }[]) {
  parent.postMessage({ type: "ninja:applied", applied }, location.origin);
}

async function renderSite(picks: string[], font: PreviewFont): Promise<void> {
  const response = await fetch(BEFORE_URL);
  const html = await response.text();
  const parser = new DOMParser();
  const source = parser.parseFromString(html, "text/html");
  const base = new URL(BEFORE_URL, location.href);

  // 相対の URL を、ビフォーのページの場所から見た絶対の URL に直す。
  // ページ内のリンク(#faq)はそのままにする。<base> を使うと、これが別のページへ飛んでしまう。
  for (const el of Array.from(source.querySelectorAll("[href], [src]"))) {
    for (const name of ["href", "src"]) {
      const value = el.getAttribute(name);
      if (value && !value.startsWith("#")) {
        el.setAttribute(name, new URL(value, base).pathname);
      }
    }
  }

  document.documentElement.lang = source.documentElement.lang;
  document.title = source.title;
  for (const node of Array.from(source.head.children)) {
    if (node.tagName !== "TITLE" && node.tagName !== "META") {
      document.head.append(document.importNode(node, true));
    }
  }
  applyPreviewFont(font);

  const scripts = Array.from(source.body.querySelectorAll("script"));
  for (const script of scripts) script.remove();
  document.body.className = source.body.className;
  const bodyNodes = Array.from(source.body.childNodes).map((node) =>
    document.importNode(node, true),
  );
  document.body.replaceChildren(...bodyNodes);

  // ページ自身のスクリプトを先に動かす。実際のサイトでも、部品は後から載る。
  // DOMParser で読んだ script は実行されないので、作り直して差し込む。
  for (const original of scripts) await runScript(original);

  const applied: { key: string; selector: string; count: number }[] = [];
  for (const pick of picks) {
    const { key, variant } = splitPick(pick.slice(pick.indexOf(":") + 1));
    const lab = findLab(key);
    if (!lab?.meta.replaces) continue;
    await defineLab(lab);
    const count = applySwap(document, {
      selector: lab.meta.replaces,
      tag: lab.tag,
      mode: lab.meta.mode ?? "replace",
      // 目録に無い見た目は付けない(古い URL でも、既定の見た目で出る)
      variant: lab.variants.some((v) => v.name === variant) ? variant : null,
    });
    applied.push({ key: lab.key, selector: lab.meta.replaces, count });
  }
  report(applied);
}

function applyPreviewFont(font: PreviewFont): void {
  const fontFamilies: Partial<Record<PreviewFont, string>> = {
    "yuji-boku": "Yuji Boku",
    "kaisei-decol": "Kaisei Decol:wght@400;500;700",
    "reggae-one": "Reggae One",
    dotgothic16: "DotGothic16",
  };
  const family = fontFamilies[font];
  if (!family) return;

  const preconnect = document.createElement("link");
  preconnect.rel = "preconnect";
  preconnect.href = "https://fonts.googleapis.com";
  document.head.append(preconnect);

  const crossOrigin = document.createElement("link");
  crossOrigin.rel = "preconnect";
  crossOrigin.href = "https://fonts.gstatic.com";
  crossOrigin.crossOrigin = "anonymous";
  document.head.append(crossOrigin);

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  const query = new URLSearchParams({ family, display: "swap" });
  stylesheet.href = `https://fonts.googleapis.com/css2?${query}`;
  document.head.append(stylesheet);

  const cssFamily = family.split(":", 1)[0];
  document.body.style.fontFamily = `"${cssFamily}", serif`;
}

function runScript(original: HTMLScriptElement): Promise<void> {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    for (const attr of Array.from(original.attributes)) {
      script.setAttribute(attr.name, attr.value);
    }
    script.textContent = original.textContent;
    if (script.src) {
      script.addEventListener("load", () => resolve());
      script.addEventListener("error", () => resolve());
      document.body.append(script);
    } else {
      document.body.append(script);
      resolve();
    }
  });
}

async function renderCompare(kind: string | null): Promise<void> {
  const style = document.createElement("style");
  style.textContent = compareCss;
  document.head.append(style);

  const candidates: Lab[] = (kind ? labsByKind().get(kind) : undefined) ?? [];
  if (candidates.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = kind
      ? `「${kind}」の案は、まだありません。pnpm new:lab ${kind} <案の名前> で作れます。`
      : "種類を選んでください。";
    document.body.append(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "cards";
  for (const lab of candidates) {
    await defineLab(lab);

    const card = document.createElement("section");
    card.className = "card";

    const head = document.createElement("header");
    const name = document.createElement("h2");
    name.textContent = lab.key;
    const aim = document.createElement("p");
    aim.textContent = lab.meta.aim ?? "(ねらいは未記入)";
    head.append(name, aim);

    if (lab.meta.examples?.length) {
      card.classList.add("has-examples");
      const row = document.createElement("div");
      row.className = "examples";
      for (const example of lab.meta.examples) {
        const item = document.createElement("figure");
        item.className = "example";
        const caption = document.createElement("figcaption");
        caption.textContent = example.label;
        const stage = stageFor({ lab, variant: null, sample: example.sample });
        item.append(stage, caption);
        row.append(item);
      }
      card.append(head, row, tagLine(lab, null));
      list.append(card);
      continue;
    }

    if (lab.variants.length === 0) {
      const stage = stageFor({ lab, variant: null });
      card.append(head, stage, tagLine(lab, null));
      list.append(card);
      continue;
    }

    // 見た目違いは、別の案としてではなく、同じ部品の 1 枚の中に並べる。
    // 切り替え式にしないのは、同時に見えないと比べられないため
    card.classList.add("has-variants");
    const count = document.createElement("span");
    count.className = "variant-count";
    count.textContent = `見た目 ${lab.variants.length} つ`;
    name.append(" ", count);

    const row = document.createElement("div");
    row.className = "variants";
    lab.variants.forEach((variant, index) => {
      const item = document.createElement("figure");
      item.className = "variant";
      const caption = document.createElement("figcaption");
      const label = document.createElement("strong");
      label.textContent = index === 0 ? `${variant.name}(既定)` : variant.name;
      caption.append(label);
      if (variant.aim) {
        const note = document.createElement("span");
        note.textContent = variant.aim;
        caption.append(note);
      }
      const stage = stageFor({ lab, variant: variant.name });
      const tag = tagLine(lab, variant.name);
      item.append(stage, caption, tag);
      row.append(item);
    });
    card.append(head, row);
    list.append(card);
  }
  document.body.append(list);
}

interface StageOptions {
  lab: Lab;
  variant: string | null;
  sample?: string;
}

function stageFor({ lab, variant, sample }: StageOptions): HTMLElement {
  const stage = document.createElement("div");
  stage.className = "stage";
  const el = document.createElement(lab.tag);
  if (variant) el.setAttribute("variant", variant);
  // 見本の中身は、案を作った本人が meta.json に書いた HTML。手元の確認環境だけで使う
  el.innerHTML = sample ?? sampleFor(lab);
  stage.append(el);
  return stage;
}

function tagLine(lab: Lab, variant: string | null): HTMLElement {
  const tag = document.createElement("code");
  const variantAttribute = variant ? ` variant="${variant}"` : "";
  tag.textContent = `<${lab.tag}${variantAttribute}>`;
  return tag;
}
