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
