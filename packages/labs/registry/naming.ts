/** 試作 1 つを指す名前。フォルダ `src/<user>/<dir>/` から決まる。 */
export interface LabId {
  user: string;
  dir: string;
}

const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * `../src/kounoti/button-shizumu/index.ts` のような glob のパスから名前を取り出す。
 * 形が合わないもの(大文字、記号、階層の過不足)は null。タグ名にできないため。
 */
export function parseLabPath(path: string): LabId | null {
  const match = /(?:^|\/)src\/([^/]+)\/([^/]+)\/[^/]+$/.exec(path);
  if (!match) return null;
  const [, user, dir] = match;
  if (!user || !dir || !SEGMENT.test(user) || !SEGMENT.test(dir)) return null;
  return { user, dir };
}

/** 画面や URL で使う短い名前。`kounoti/button-shizumu` */
export function labKey(id: LabId): string {
  return `${id.user}/${id.dir}`;
}

/**
 * 試作のタグ名。人の名前が入るので、同じ種類を複数の人が作っても重ならない。
 * 採用されると `ninja-<種類>` に変わる。
 */
export function tagNameFor(id: LabId): string {
  return `labs-${id.user}-${id.dir}`;
}

/** meta.json に kind が無い時の予備。フォルダ名の最初の語を種類とみなす。 */
export function kindFromDir(dir: string): string {
  return dir.split("-")[0] ?? dir;
}

/** 見た目違い(variant)1 つ。同じ部品の、処理は同じで見た目だけが違う物。 */
export interface LabVariant {
  /** `variant` 属性の値。小文字の英数字とハイフン */
  name: string;
  /** ねらいを 1 行で */
  aim?: string;
}

/**
 * meta.json の variants を、使える形に揃える。
 * 名前だけ(文字列)でも、`{ name, aim }` でも書ける。先頭が既定の見た目。
 * 属性の値にできない名前と、重なった名前は読み飛ばす。
 * 2 つに満たない時は、見た目違いが無い物として扱う(比べる相手がいないため)。
 */
export function normalizeVariants(raw: unknown): LabVariant[] {
  if (!Array.isArray(raw)) return [];
  const list: LabVariant[] = [];
  for (const item of raw) {
    const name = typeof item === "string" ? item : (item as { name?: unknown } | null)?.name;
    if (typeof name !== "string" || !SEGMENT.test(name)) continue;
    if (list.some((v) => v.name === name)) continue;
    const aim = typeof item === "string" ? undefined : (item as { aim?: unknown }).aim;
    list.push(typeof aim === "string" && aim ? { name, aim } : { name });
  }
  return list.length >= 2 ? list : [];
}
