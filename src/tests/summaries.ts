/** Parts of the summaries that related tests have in common. */
import type { asymmetricTails } from "../core/calibration.js";
import { chiSquareDensity, fDensity, studentDensity } from "../core/distributions.js";
import { block, tailConditions, texChoose, texNumber, texShort } from "../core/summary.js";
import type { SelectedMass, SummaryBlock, Tail } from "../core/types.js";

/** `u^{e}` as a factor: nothing for e = 0 and a bare `u` for e = 1. */
const power = (exponent: number): string =>
  exponent === 0 ? "" : exponent === 1 ? "u" : `u^{${texNumber(exponent)}}`;

/** Density of Student's t; `text` explains why it is the reference curve. */
export const studentCurve = (text: string, df: number): SummaryBlock =>
  block(
    `${text} The constant $c_{\\nu}$ makes the total area 1.`,
    String.raw`f_{\nu}(u) = c_{\nu}\left(1+\frac{u^2}{\nu}\right)^{-(\nu+1)/2}`,
    String.raw`f_{${texShort(df)}}(u) \approx ${texShort(studentDensity(0, df))}\left(1+\frac{u^2}{${texShort(df)}}\right)^{-${texShort((df + 1) / 2)}}`,
  );

export const chiSquareCurve = (text: string, df: number): SummaryBlock =>
  block(
    `${text} The constant $c_{\\nu}$ makes the total area 1.`,
    String.raw`f_{\nu}(u) = c_{\nu}\,u^{\nu/2-1}\,e^{-u/2} \quad u > 0`,
    String.raw`f_{${df}}(u) \approx ${texShort(chiSquareDensity(1, df) * Math.exp(0.5))}\,${power(df / 2 - 1)}\,e^{-u/2}`,
  );

export const fCurve = (text: string, a: number, b: number): SummaryBlock =>
  block(
    `${text} The constant $c$ makes the total area 1.`,
    String.raw`f(u) = c\,u^{\nu_1/2-1}\left(1+\frac{\nu_1u}{\nu_2}\right)^{-(\nu_1+\nu_2)/2} \quad u > 0`,
    String.raw`f(u) \approx ${texShort(fDensity(1, a, b) * (1 + a / b) ** ((a + b) / 2))}\,${power(a / 2 - 1)}\left(1+\frac{${a}u}{${b}}\right)^{-${texNumber((a + b) / 2)}}`,
  );

/** The p-value as an area under the reference curve. */
export const areaStep = (
  area: string,
  areaValue: string,
  pValue: number,
  relation = "=",
): SummaryBlock =>
  block(
    "The p-value is the area under this curve over the extreme region, shown in red in the plot.",
    `p ${relation} ${area}`,
    String.raw`p ${relation} ${areaValue} \approx ${texShort(pValue)}`,
  );

/** Extreme region of a skewed statistic on (0, ∞), with equal areas cut off in both tails. */
export function equalTailedRegion(
  statistic: number,
  tail: Tail,
  { lower, upper, cuts }: ReturnType<typeof asymmetricTails>,
  variable: string,
  observed: string,
  symbol: string,
  density: string,
) {
  const at = texShort(statistic);
  if (tail !== "two") {
    const sign = tail === "less" ? String.raw`\le` : String.raw`\ge`;
    const area = (bound: string) =>
      tail === "less"
        ? String.raw`\int_0^{${bound}} ${density}(u)\,du`
        : String.raw`\int_{${bound}}^{\infty} ${density}(u)\,du`;
    return {
      closeness: tail === "less" ? "as small as ours or smaller" : "at least as large as ours",
      rule: `A sample is at least as extreme if its $${variable}$ is ${tail === "less" ? "at most" : "at least"} the observed $${observed}$.`,
      region: `${variable} ${sign} ${observed}`,
      regionValue: `${variable} ${sign} ${at}`,
      area: area(observed),
      areaValue: area(at),
    };
  }
  const isLower = lower <= upper;
  const own = isLower ? String.raw`${variable} \le ${at}` : String.raw`${variable} \ge ${at}`;
  const both =
    cuts && Math.min(lower, upper) > 0
      ? String.raw`${variable} \le ${texShort(cuts[0])} \text{ or } ${variable} \ge ${texShort(cuts[1])}`
      : own;
  return {
    closeness: "at least as far out in either tail as ours",
    rule: `The distribution of $${variable}$ is skewed, so “equally far from the centre” has no clear meaning. We compare tail areas instead. The observed $${observed}$ cuts off a certain area in its smaller tail, and we count the same area in the other tail. One of the two cut points $${symbol}_L$ and $${symbol}_U$ is $${observed}$ itself.`,
    region: String.raw`${variable} \le ${symbol}_L \text{ or } ${variable} \ge ${symbol}_U`,
    regionValue: both,
    area: String.raw`2\min\left\{\int_0^{${observed}} ${density}(u)\,du, \int_{${observed}}^{\infty} ${density}(u)\,du\right\}`,
    areaValue: String.raw`2\min\{${texShort(lower)}, ${texShort(upper)}\}`,
  };
}

/** Extreme region of a discrete statistic, ordered by distance from its null centre. */
export function discreteRegion(
  points: readonly SelectedMass[],
  tail: Tail,
  variable: string,
  observed: string,
  centre = "0",
  centreValue = 0,
) {
  const deviation = (symbol: string) =>
    centre === "0" ? `|${symbol}|` : String.raw`\left|${symbol}-${centre}\right|`;
  const { closeness, region } = {
    two: {
      closeness: `at least as far from $${centre}$ as ours`,
      region: String.raw`${deviation(variable)} \ge ${deviation(observed)}`,
    },
    greater: {
      closeness: "at least as large as ours",
      region: String.raw`${variable} \ge ${observed}`,
    },
    less: {
      closeness: "at most as large as ours",
      region: String.raw`${variable} \le ${observed}`,
    },
  }[tail];
  const regionValue =
    tailConditions(points, variable).join(String.raw` \text{ or } `) ||
    String.raw`\text{every } ${variable}`;
  /** For the opening sentence, which comes before any symbol is defined. */
  const closenessValue =
    tail === "two" ? `at least as far from $${texNumber(centreValue)}$ as ours` : closeness;
  return { closeness, closenessValue, region, regionValue };
}

/** The p-value as a share of equally likely arrangements. */
export const countingStep = (
  text: string,
  arrangements: string,
  total: string,
  count: number,
  totalCount: number,
): SummaryBlock =>
  block(
    text,
    String.raw`p = \frac{\#\{\text{extreme ${arrangements}}\}}{${total}}`,
    String.raw`p = \frac{${count}}{${totalCount}} \approx ${texShort(count / totalCount)}`,
  );

/** Calculation for a count that is Binomial(m, 1/2) under the null. */
export const fairCoinSteps = (
  regionValue: string,
  m: number,
  observed: number,
  mass: number,
  pValue: number,
  { trial, success }: { trial: string; success: string },
): SummaryBlock[] => [
  block(
    `${trial}, like the toss of a fair coin. So $K$ is binomial: $P_0(k)$ is the probability of one particular pattern of $m$ directions, times the number of patterns with $k$ pairs ${success}.`,
    String.raw`P_0(k) = \binom{m}{k}\left(\frac{1}{2}\right)^m`,
    String.raw`P_0(${observed}) = \binom{${m}}{${observed}}\left(\frac{1}{2}\right)^{${m}} \approx ${texShort(mass)}`,
    {
      title: "Show the counting",
      blocks: [
        block(
          "The pairs are independent, so each particular pattern of directions has the same probability, a product of $m$ factors $1/2$.",
          String.raw`\left(\frac{1}{2}\right)^m`,
          String.raw`\left(\frac{1}{2}\right)^{${m}} \approx ${texShort(0.5 ** m)}`,
        ),
        block(
          `A pattern is fixed by which $k$ of the $m$ pairs are the ones ${success}, so the number of patterns is`,
          String.raw`\binom{m}{k}`,
          texChoose(m, observed),
        ),
      ],
    },
  ),
  block(
    "The p-value is the total probability of the extreme counts, the red bars in the plot.",
    String.raw`p = \sum_{k \text{ extreme}} P_0(k)`,
    String.raw`p = \sum_{${regionValue.replaceAll("K", "k")}} P_0(k) \approx ${texShort(pValue)}`,
  ),
];
