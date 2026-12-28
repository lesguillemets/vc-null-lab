/** Helpers for the short account of a p-value: assumptions, extreme outcomes, calculation. */
import { formatNumber } from "./statistics.js";
import type { SelectedMass, SummaryBlock } from "./types.js";

export const block = (text: string, formula?: string, value?: string): SummaryBlock => ({
  text,
  formula,
  value,
});

/** A number as TeX, with powers of ten written out. */
export function texNumber(x: number): string {
  const [digits, exponent] = formatNumber(x).split("e");
  return exponent === undefined ? digits : String.raw`${digits} \times 10^{${Number(exponent)}}`;
}
/** Three significant digits, for running text. */
export const texShort = (x: number): string => texNumber(Number(x.toPrecision(3)));

/** `p = 0.0194`, or `p \approx 0` when the probability underflows. */
export const texPValue = (p: number): string =>
  p === 0 ? String.raw`p \approx 0` : `p = ${texShort(p)}`;

/** A probability as an everyday share, such as "about 24%". */
export function share(p: number): string {
  if (p > 1 - 1e-9) return "100%";
  if (p > 0.99) return "more than 99%";
  if (p < 0.0001) return "less than 0.01%";
  return `about ${Number((100 * p).toPrecision(2))}%`;
}

/** The selected counts of a discrete reference as conditions on `k`: none if all are selected. */
export function tailConditions(points: readonly SelectedMass[]): string[] {
  const first = points.findIndex((point) => !point.tail);
  if (first < 0) return [];
  const last = points.findLastIndex((point) => !point.tail);
  const conditions: string[] = [];
  if (first > 0) conditions.push(String.raw`k \le ${points[first - 1].x}`);
  if (last < points.length - 1) conditions.push(String.raw`k \ge ${points[last + 1].x}`);
  return conditions;
}
