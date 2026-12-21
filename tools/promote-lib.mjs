// 採用(promote)の時に、案のフォルダの外を指す読み込みを見分ける。
//
// 自分のフォルダの直下(src/<ユーザー名>/<名前>.ts)に置いた物は、
// 案の間で共有するファイルとして、一緒に core へ写す。

/** `from "…"` の中身を、出てきた順に返す */
function specifiers(source) {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

/** 直下の共有のファイルを指す形か。`../名前` か `../名前.ts` */
const SHARED = /^\.\.\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.(?:ts|js|mjs))?$/;

/** 共有のファイルの名前(拡張子なし)を、重なりを除いて返す */
export function sharedImports(source) {
  const names = new Set();
  for (const spec of specifiers(source)) {
    const name = spec.match(SHARED)?.[1];
    if (name) names.add(name);
  }
  return [...names];
}

/** 案のフォルダの外を指す読み込みのうち、共有のファイルではない物を返す */
export function otherRelativeImports(source) {
  return specifiers(source).filter((spec) => spec.startsWith("../") && !SHARED.test(spec));
}

/** 共有のファイルを、隣に置いた物として読むように直す */
export function useSharedBeside(source) {
  return source.replaceAll(/(from\s+["'])([^"']+)(["'])/g, (whole, head, spec, tail) => {
    const name = spec.match(SHARED)?.[1];
    return name ? `${head}./${name}${tail}` : whole;
  });
}
