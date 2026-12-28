/** Helpers for the short account of a p-value: assumptions, extreme outcomes, calculation. */
import { logChoose } from "./distributions.js";
import { formatNumber } from "./statistics.js";
import type { SelectedMass, SummaryBlock, Tail } from "./types.js";

export const block = (
  text: string,
  formula?: string,
  value?: string,
  detail?: SummaryBlock["detail"],
): SummaryBlock => ({ text, formula, value, detail });

/** A number as TeX, with powers of ten written out. */
function texDecimal(value: string): string {
  const [digits, exponent] = value.split("e");
  return exponent === undefined
    ? digits
    : String.raw`${Number(digits)} \times 10^{${Number(exponent)}}`;
}
/** Preserve the entered parameter. Rounding it can change the null hypothesis. */
export const texInput = (x: number): string => texDecimal(String(x));
export const texNumber = (x: number): string => texDecimal(formatNumber(x));

/** Three significant digits, for running text. */
export const texShort = (x: number): string => texNumber(Number(x.toPrecision(3)));

/** A rounded probability can look exact, particularly near 1. */
export const texPValue = (p: number): string =>
  p === 1 ? "p = 1" : String.raw`p \approx ${texShort(p)}`;

/** A probability as an everyday share, such as "about 24%". */
export function share(p: number): string {
  if (p > 1 - 1e-9) return "100%";
  if (p > 0.99) return "more than 99%";
  if (p < 0.0001) return "less than 0.01%";
  return `about ${Number((100 * p).toPrecision(2))}%`;
}

/** The selected points of a discrete reference as conditions: none if all are selected. */
export function tailConditions(points: readonly SelectedMass[], variable = "k"): string[] {
  const first = points.findIndex((point) => !point.tail);
  if (first < 0) return [];
  const last = points.findLastIndex((point) => !point.tail);
  const conditions: string[] = [];
  if (first > 0) conditions.push(String.raw`${variable} \le ${texNumber(points[first - 1].x)}`);
  if (last < points.length - 1)
    conditions.push(String.raw`${variable} \ge ${texNumber(points[last + 1].x)}`);
  return conditions;
}
/** The selected counts as one TeX condition, such as `k \le 5 \text{ or } k \ge 15`. */
export const extremeCounts = (points: readonly SelectedMass[]): string =>
  tailConditions(points).join(String.raw` \text{ or } `) || String.raw`\text{every } k`;

/** `\binom{n}{k} = …`, rounded once the count is too long to read. */
export function texChoose(n: number, k: number): string {
  const count = Math.exp(logChoose(n, k));
  return String.raw`\binom{${n}}{${k}} ${
    count < 1e9 ? `= ${Math.round(count)}` : String.raw`\approx ${texNumber(count)}`
  }`;
}
/** A number as the base of a power or after a minus sign. */
export function texBase(value: number | string): string {
  const tex = typeof value === "number" ? texNumber(value) : value;
  return tex.startsWith("-") || tex.includes("times") ? `(${tex})` : tex;
}

/** The extreme region of a statistic with a symmetric continuous reference, and the area over it. */
export function symmetricRegion(
  statistic: number,
  tail: Tail,
  variable: string,
  observed: string,
  density: string,
  densityValue = density,
) {
  const cut = texShort(tail === "two" ? Math.abs(statistic) : statistic);
  const parts = (at: string, curve: string) =>
    ({
      two: (bound: string) => [
        String.raw`|${variable}| \ge ${bound}`,
        String.raw`2\int_{${bound}}^{\infty} ${curve}(u)\,du`,
      ],
      greater: (bound: string) => [
        String.raw`${variable} \ge ${bound}`,
        String.raw`\int_{${bound}}^{\infty} ${curve}(u)\,du`,
      ],
      less: (bound: string) => [
        String.raw`${variable} \le ${bound}`,
        String.raw`\int_{-\infty}^{${bound}} ${curve}(u)\,du`,
      ],
    })[tail](at);
  const [region, area] = parts(tail === "two" ? `|${observed}|` : observed, density);
  const [regionValue, areaValue] = parts(cut, densityValue);
  const closeness = {
    two: "at least as far from 0 as ours",
    greater: "at least as large as ours",
    less: "as low as ours or lower",
  }[tail];
  return { closeness, region, regionValue, area, areaValue };
}
