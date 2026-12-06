import { kindInfo } from "@ninja-ui/labs/kinds";
import type { Lab } from "@ninja-ui/labs/registry";

/**
 * 触り比べの画面で、部品の中に入れる中身。
 * 同じ種類の案を、同じ中身で並べて比べるため、既定は種類の目録(kinds.json)から取る。
 * 案ごとに変えたい時は、その案の meta.json に sample を書く。
 */
export function sampleFor(lab: Lab): string {
  return lab.meta.sample ?? kindInfo(lab.kind)?.sample ?? "見本の中身";
}
