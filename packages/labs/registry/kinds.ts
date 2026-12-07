import catalog from "../kinds.json";

/**
 * 部品の種類の目録。
 *
 * 「ボタン」「ダイアログ」など、よくある種類の名前を先に決めておく。
 * 名前が揃っていれば、別々の人が作った同じ種類の案が、触り比べで並ぶ。
 * ここに無い種類(どんでん返し、隠し扉など)を作ってもよい。目録は後から足せる。
 */
export interface KindInfo {
  /** フォルダ名や meta.json の kind に使う名前 */
  kind: string;
  /** 画面に出す日本語の名前 */
  label: string;
  /** どういう部品か。名前を知らない人にも伝わるよう、1〜2 文で書く */
  about?: string;
  /** ビフォーのページの、どこにあるか */
  where?: string;
  /** ビフォーのページで、この種類に当たる部品のセレクタ。無ければ null */
  replaces: string | null;
  /** 載せ替え方の既定。ページのスクリプトが元の要素を握っている種類は wrap */
  mode?: "replace" | "wrap";
  /** 触り比べの画面で中に入れる HTML の既定 */
  sample: string;
}

// JSON からは mode がただの文字列として読まれるので、ここで型を決める
export const kinds = catalog as KindInfo[];

export function kindInfo(kind: string): KindInfo | undefined {
  return kinds.find((item) => item.kind === kind);
}

export function kindLabel(kind: string): string {
  return kindInfo(kind)?.label ?? kind;
}
