import {
  chiSquareDensity,
  clamp,
  fDensity,
  fSurvival,
  normalDensity,
  normalSurvival,
  regularisedGammaQ,
  studentDensity,
  studentSurvival,
} from "./distributions.js";
import { selectDiscreteTail } from "./exact.js";
import { formatNumber as f } from "./statistics.js";
import type {
  CalibrationResult,
  ContinuousReference,
  DiscreteReference,
  ProbabilityMass,
  Tail,
  TwoSidedOrdering,
} from "./types.js";

function symmetricPValue(value: number, survival: (x: number) => number, tail: Tail): number {
  if (tail === "less") return clamp(survival(-value));
  if (tail === "greater") return clamp(survival(value));
  return clamp(2 * survival(Math.abs(value)));
}
export function normalReference(z: number, tail: Tail): CalibrationResult<ContinuousReference> {
  return {
    statistic: z,
    symbol: "z",
    pValue: symmetricPValue(z, normalSurvival, tail),
    distribution: {
      kind: "continuous",
      name: "Standard normal N(0, 1)",
      pdf: normalDensity,
      range: [-4, 4],
      symmetric: true,
      tail,
    },
  };
}
export function studentReference(
  t: number,
  df: number,
  tail: Tail,
): CalibrationResult<ContinuousReference> {
  return {
    statistic: t,
    symbol: "t",
    pValue: symmetricPValue(t, (x) => studentSurvival(x, df), tail),
    distribution: {
      kind: "continuous",
      name: `Student t · ${f(df)} df`,
      pdf: (x) => studentDensity(x, df),
      range: [-4.5, 4.5],
      symmetric: true,
      tail,
    },
  };
}
export function chiSquareReference(q: number, df: number): CalibrationResult<ContinuousReference> {
  return {
    statistic: q,
    symbol: "χ²",
    pValue: regularisedGammaQ(df / 2, q / 2),
    distribution: {
      kind: "continuous",
      name: `Chi-square · ${df} df`,
      pdf: (x) => chiSquareDensity(x, df),
      range: [0, Math.max(8, df + 4 * Math.sqrt(2 * df))],
      tail: "greater",
    },
  };
}
export function fReference(
  q: number,
  df1: number,
  df2: number,
): CalibrationResult<ContinuousReference> {
  return {
    statistic: q,
    symbol: "F",
    pValue: fSurvival(q, df1, df2),
    distribution: {
      kind: "continuous",
      name: `F(${f(df1)}, ${f(df2)})`,
      pdf: (x) => fDensity(x, df1, df2),
      range: [0, Math.max(5, 3 + 12 / df2)],
      tail: "greater",
    },
  };
}
export function exactReference(
  points: readonly ProbabilityMass[],
  observed: number,
  tail: Tail,
  centre: number,
  name: string,
  symbol = "T",
  ordering: TwoSidedOrdering = "distance",
): CalibrationResult<DiscreteReference> {
  const selection = selectDiscreteTail(points, observed, tail, centre, ordering);
  return {
    statistic: observed,
    symbol,
    pValue: selection.pValue,
    distribution: { kind: "discrete", name, points: selection.points, tail },
  };
}
/** Upper/lower tails of an asymmetric continuous reference.
 * The two-sided convention doubles the smaller tail, and the cut points
 * locate both equal-probability tails for the plot.
 */
export function asymmetricTails(
  observed: number,
  tail: Tail,
  cdf: (x: number) => number,
  survival: (x: number) => number,
  initialUpper: number,
): {
  lower: number;
  upper: number;
  pValue: number;
  cuts?: readonly [number, number];
} {
  const lower = cdf(observed);
  const upper = survival(observed);
  if (tail === "less") return { lower, upper, pValue: clamp(lower) };
  if (tail === "greater") return { lower, upper, pValue: clamp(upper) };
  const small = Math.min(lower, upper);
  let high = Math.max(observed, initialUpper);
  while (survival(high) > small && high < 1e12) high *= 2;

  function bisect(below: (x: number) => boolean): number {
    let a = 0;
    let b = high;
    for (let i = 0; i < 100; i++) {
      const middle = (a + b) / 2;
      if (below(middle)) a = middle;
      else b = middle;
    }
    return (a + b) / 2;
  }

  return {
    lower,
    upper,
    pValue: clamp(2 * small),
    cuts: [bisect((x) => cdf(x) < small), bisect((x) => survival(x) > small)],
  };
}
