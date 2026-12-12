import {
  kindFromDir,
  type LabVariant,
  labKey,
  normalizeVariants,
  parseLabPath,
  tagNameFor,
} from "./naming";

export type { LabVariant };

/**
 * 試作の一覧を、フォルダから自動で組む。
 *
 * 一覧や登録のファイルを手で書くと、3人が同じファイルを編集してぶつかる。
 * ここは `src/<ユーザー名>/<種類-案>/index.ts` を置くだけで拾われる。
 * (import.meta.glob は Vite の機能。確認環境が Vite なのでここで使っている)
 */

/** 各案の meta.json の中身。書くのは kind だけでもよい。 */
export interface LabMeta {
  author?: string;
  /** 部品の種類。同じ種類の案が、触り比べの画面で並ぶ */
  kind?: string;
  /** ねらいを 1 行で */
  aim?: string;
  /** ビフォーのページのどの部品を載せ替えるか(CSS セレクタ)。任意 */
  replaces?: string;
  /**
   * 載せ替え方。
   * replace = 元の要素を置き換え、中身と属性を引き継ぐ(既定)
   * wrap    = 元の要素を残し、外側を包む
   */
  mode?: "replace" | "wrap";
  /** 触り比べの画面で中に入れる HTML。無ければ種類ごとの既定を使う */
  sample?: string;
  /** 同じ案を異なる入力で並べて比べる例。 */
  examples?: { label: string; sample: string }[];
  /**
   * 見た目違い。処理は同じで、見た目だけが違う物を 1 つの部品にまとめる時に書く。
   * 部品は `variant` 属性でこれを切り替える。先頭が既定(属性が無い時の見た目)。
   * 名前だけでも、`{ "name": "carved", "aim": "…" }` でも書ける。
   */
  variants?: (string | LabVariant)[];
}

export interface Lab {
  /** `kounoti/button-shizumu` */
  key: string;
  user: string;
  dir: string;
  /** `labs-kounoti-button-shizumu` */
  tag: string;
  kind: string;
  meta: LabMeta;
  /** 見た目違い。無ければ空 */
  variants: LabVariant[];
  load: () => Promise<CustomElementConstructor>;
}

type LabModule = { default?: CustomElementConstructor };

const modules = import.meta.glob<LabModule>("../src/*/*/index.ts");
const metas = import.meta.glob<LabMeta>("../src/*/*/meta.json", {
  eager: true,
  import: "default",
});

function metaFor(indexPath: string): LabMeta {
  return metas[indexPath.replace(/index\.ts$/, "meta.json")] ?? {};
}

export const labs: Lab[] = Object.entries(modules)
  .flatMap(([path, loader]) => {
    const id = parseLabPath(path);
    if (!id) {
      console.warn(`[labs] 名前の形が合わないので読み飛ばしました: ${path}`);
      return [];
    }
    const meta = metaFor(path);
    const key = labKey(id);
    return [
      {
        ...id,
        key,
        tag: tagNameFor(id),
        kind: meta.kind ?? kindFromDir(id.dir),
        meta,
        variants: normalizeVariants(meta.variants),
        load: async () => {
          const mod = await loader();
          if (typeof mod.default !== "function") {
            throw new Error(
              `[labs] ${key}/index.ts は、カスタム要素のクラスを export default してください`,
            );
          }
          return mod.default;
        },
      },
    ];
  })
  .sort((a, b) => a.key.localeCompare(b.key));

export function findLab(key: string): Lab | undefined {
  return labs.find((lab) => lab.key === key);
}

/** 種類ごとにまとめる。触り比べと、載せ替えの選択に使う。 */
export function labsByKind(): Map<string, Lab[]> {
  const byKind = new Map<string, Lab[]>();
  for (const lab of labs) {
    const list = byKind.get(lab.kind) ?? [];
    list.push(lab);
    byKind.set(lab.kind, list);
  }
  return byKind;
}

/** 試作をタグとして登録する。同じタグを 2 回登録しない。 */
export async function defineLab(lab: Lab): Promise<void> {
  if (customElements.get(lab.tag)) return;
  const ctor = await lab.load();
  if (!customElements.get(lab.tag)) customElements.define(lab.tag, ctor);
}
