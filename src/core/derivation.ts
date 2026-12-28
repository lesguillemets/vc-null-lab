import { formatNumber as f } from "./statistics.js";
import type {
  CalculationStep,
  CalibrationResult,
  ContinuousReference,
  DiscreteReference,
  Tail,
  TwoSidedOrdering,
} from "./types.js";

/** A worked step connects a probabilistic argument to a symbolic calculation and
 * its live numerical evaluation. Formulas are authored TeX (see ui/math.ts), never user input.
 */
export function step(
  label: string,
  explanation: string,
  formula: string,
  value: string,
): CalculationStep {
  return { label, explanation, formula, value };
}

interface ContinuousTailOptions {
  /** TeX symbol of the random variable under the null, e.g. T, Z or X^2. */
  variable: string;
  observed: string;
  /** Whether the reference law is a finite-sample approximation or limiting law. */
  approximate?: boolean;
}

/** TeX symbols are also shown in the plain-text numerical evaluation. */
const plainSymbol = (tex: string): string => tex.replace("^2", "²");

/** Convert a symmetric or right-tail discrepancy reference into an explicit
 * probability statement. The formula changes with the selected alternative.
 */
export function continuousTailStep(
  result: CalibrationResult<ContinuousReference>,
  { variable, observed, approximate = false }: ContinuousTailOptions,
): CalculationStep {
  const tail = result.distribution.tail;
  const obs = String.raw`${observed}_{\text{obs}}`;
  const plain = plainSymbol(variable);
  const eq = approximate ? "≈" : "=";
  const relation = approximate ? String.raw`\approx` : "=";
  const probability = approximate ? String.raw`P_{\text{ref}}` : "P_0";
  const numericalProbability = approximate ? "P_ref" : "P₀";
  const density = approximate ? String.raw`f_{\text{ref}}` : "f_0";
  const law = approximate
    ? "Using the approximate null reference"
    : "Using the derived null distribution";
  let formula: string;
  let event: string;
  let explanation: string;
  if (tail === "two") {
    formula = String.raw`p ${relation} ${probability}(|${variable}| \ge |${obs}|) = 2\int_{|${obs}|}^{\infty} ${density}(u)\,du`;
    event = `${numericalProbability}(|${plain}| ≥ ${f(Math.abs(result.statistic))})`;
    explanation = `${law}, imagine recalculating the statistic from fresh samples satisfying H₀. The null law is symmetric, so deviations in either direction at least as large in absolute value as the observation are equally relevant. Integrate both tails; by symmetry this is twice the upper-tail area.`;
  } else if (tail === "less") {
    formula = String.raw`p ${relation} ${probability}(${variable} \le ${obs}) = \int_{-\infty}^{${obs}} ${density}(u)\,du`;
    event = `${numericalProbability}(${plain} ≤ ${f(result.statistic)})`;
    explanation = `${law}, values at or below the observed statistic are evidence in the selected lower-tail direction. The required probability is the area beneath the reference density to the left of that observation.`;
  } else {
    formula = String.raw`p ${relation} ${probability}(${variable} \ge ${obs}) = \int_{${obs}}^{\infty} ${density}(u)\,du`;
    event = `${numericalProbability}(${plain} ≥ ${f(result.statistic)})`;
    explanation = `${law}, values at or above the observed statistic are at least as extreme in the direction being tested. The probability of obtaining such a statistic in a null repetition is the area under the reference density from the observation to infinity.`;
  }
  return step(
    "Convert the statistic into a null probability",
    explanation +
      (approximate
        ? " The integral is exact for the reference law, but the reference law only approximates the finite-sample statistic."
        : ""),
    formula,
    `p ${eq} ${event} = ${f(result.pValue)}`,
  );
}

export function asymmetricTailStep(
  tail: Tail,
  statistic: number,
  pValue: number,
  lower: number,
  upper: number,
  variable: string,
  observed: string,
): CalculationStep {
  const obs = String.raw`${observed}_{\text{obs}}`;
  if (tail === "two") {
    return step(
      "Choose the equal-tailed two-sided probability",
      "This reference distribution is asymmetric, so distance from its centre does not identify equally rare deviations. This test instead assigns equally small probability to both tails. Double the smaller of the two observed tail areas, capped at 1. The opposite shaded tail ends at the quantile having that same probability.",
      String.raw`p = \min(1, 2\min\{P_0(${variable} \le ${obs}), P_0(${variable} \ge ${obs})\})`,
      `p = min(1, 2 min{${f(lower)}, ${f(upper)}}) = ${f(pValue)}`,
    );
  }
  const sign = tail === "less" ? "≤" : "≥";
  return step(
    "Choose the directional null probability",
    tail === "less"
      ? "For the lower-tail alternative, small values of the statistic are evidence against H₀. Integrate the null density up to the observed value; the probability of the opposite tail does not enter."
      : "For the upper-tail alternative, large values of the statistic are evidence against H₀. Integrate the null density from the observed value onwards; the probability of the opposite tail does not enter.",
    `p = P_0(${variable} ${tail === "less" ? "\\le" : "\\ge"} ${obs})`,
    `P₀(${variable} ${sign} ${f(statistic)}) = ${f(pValue)}`,
  );
}

interface DiscreteTailOptions {
  /** Symbols and conditions below are TeX. */
  variable: string;
  /** Symbol for a point in the support, e.g. k or u. */
  point: string;
  /** Symbol for the null centre, needed by distance-ordered two-sided tests. */
  centre?: string;
  ordering?: TwoSidedOrdering;
  /** State explicitly what remains fixed in a conditional null law. */
  conditioning?: string;
  /** For conditional randomisation, total number of equiprobable assignments. */
  assignments?: number;
}

/** Use the actual selected masses, including equality at the observed statistic.
 * The support values themselves need not be equiprobable.
 */
export function discreteTailStep(
  result: CalibrationResult<DiscreteReference>,
  {
    variable,
    point,
    centre = "0",
    ordering = "distance",
    conditioning,
    assignments,
  }: DiscreteTailOptions,
): CalculationStep {
  const observed = String.raw`${point}_{\text{obs}}`;
  const { tail, points } = result.distribution;
  let condition: string;
  let why: string;
  if (tail === "two" && ordering === "probability") {
    condition = String.raw`m_0(${point}) \le m_0(${observed})`;
    why =
      "For this exact two-sided convention, a possible result is at least as extreme when its null probability mass is no larger than that of the observed result. This is probability ordering, not doubling a one-sided tail.";
  } else if (tail === "two") {
    condition = String.raw`\left|${point}-${centre}\right| \ge \left|${observed}-${centre}\right|`;
    why =
      "For this two-sided convention, extremeness is measured by absolute deviation from the null centre. Select every possible statistic at least as far from that centre as the observed one, including ties at the boundary.";
  } else {
    const sign = tail === "less" ? String.raw`\le` : String.raw`\ge`;
    condition = `${point} ${sign} ${observed}`;
    why =
      tail === "less"
        ? "The lower-tail alternative treats smaller statistics as stronger evidence. Select every possible statistic no larger than the observed one."
        : "The upper-tail alternative treats larger statistics as stronger evidence. Select every possible statistic no smaller than the observed one.";
  }
  const selected = points.filter((mass) => mass.tail);
  const set =
    selected.length <= 10
      ? `{${selected.map((mass) => f(mass.x)).join(", ")}}`
      : `{${selected
          .slice(0, 4)
          .map((mass) => f(mass.x))
          .join(", ")}, …, ${selected
          .slice(-3)
          .map((mass) => f(mass.x))
          .join(", ")}}`;
  const masses =
    selected.length <= 6
      ? selected.map((mass) => f(mass.p)).join(" + ")
      : `sum of ${selected.length} selected probability masses`;
  const count = assignments === undefined ? undefined : Math.round(result.pValue * assignments);
  const value =
    assignments === undefined
      ? `Selected ${selected.length} of ${points.length} possible values: ${set}. p = ${masses} = ${f(result.pValue)}`
      : `Selected ${count} of ${assignments} equally likely assignments. p = ${count}/${assignments} = ${f(result.pValue)}`;
  const conditionOn = conditioning ? String.raw` \mid ${conditioning}` : "";
  return step(
    "Add the probabilities of outcomes at least as extreme",
    why +
      " Under the null reference, different statistic values can have different masses. The p-value is the sum of the selected masses, not the fraction of distinct statistic values. This is the highlighted region of the graph.",
    String.raw`m_0(${point}) = P_0(${variable} = ${point}${conditionOn}) \quad A = \left\{${point}\colon ${condition}\right\} \\ p = \sum_{${point} \in A} m_0(${point})`,
    value,
  );
}
