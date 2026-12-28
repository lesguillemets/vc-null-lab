/** Model and result types shared by test definitions, calibration and UI. */
export type Tail = "two" | "greater" | "less";
export const TAILS: readonly Tail[] = ["two", "greater", "less"];

export type TestGroup =
  | "Proportions & counts"
  | "Means & variances"
  | "Association & regression"
  | "Ranks & randomisation";

/** What kind of calculation gives the p-value. */
export type CalculationMethod = "sum" | "share" | "integral" | "approximation";

/** An unselected point in the null probability mass function. */
export interface ProbabilityMass {
  readonly x: number;
  readonly p: number;
}
export interface SelectedMass extends ProbabilityMass {
  readonly tail: boolean;
}

export type TwoSidedOrdering = "distance" | "probability";

interface ReferenceBase {
  readonly name: string;
  readonly tail: Tail;
}
export interface ContinuousReference extends ReferenceBase {
  readonly kind: "continuous";
  readonly pdf: (x: number) => number;
  readonly range: readonly [number, number];
  readonly symmetric?: boolean;
  /** For asymmetric equal-tailed tests. */
  readonly cuts?: readonly [number, number];
}
export interface DiscreteReference extends ReferenceBase {
  readonly kind: "discrete";
  readonly points: readonly SelectedMass[];
}
export type NullDistribution = ContinuousReference | DiscreteReference;
export interface CalibrationResult<D extends NullDistribution = NullDistribution> {
  readonly statistic: number;
  readonly symbol: string;
  readonly pValue: number;
  readonly distribution: D;
}
export interface CalculationStep {
  readonly label: string;
  /** Escaped text; `$…$` marks inline formulas. */
  readonly explanation: string;
  /** Trusted authored symbolic expression in the TeX subset of ui/math.ts. */
  readonly formula: string;
  /** Numerical evaluation derived from the live inputs (escaped text, `$…$` marks formulas). */
  readonly value: string;
}
/** Trusted authored prose with `$…$` formulas, optionally followed by a displayed formula.
 * Only numbers may be interpolated, never raw input text. */
export interface SummaryBlock {
  readonly text: string;
  /** General expression in the symbols of the test, independent of the live data. */
  readonly formula?: string;
  /** The same expression evaluated for the live data. */
  readonly value?: string;
  /** Elementary intermediate steps, collapsed until asked for. */
  readonly detail?: { readonly title: string; readonly blocks: readonly SummaryBlock[] };
}
/** What the p-value means for the live data, before the detailed derivation. */
export interface TestSummary {
  /** One sentence reading the p-value as a probability. */
  readonly reading: string;
  /** The model the test relies on whether or not the null hypothesis holds. */
  readonly assumptions: SummaryBlock;
  /** The claim supposed true only to calculate the p-value. */
  readonly nullHypothesis: SummaryBlock;
  /** Which outcomes count as at least as extreme as the observed one. */
  readonly extreme: SummaryBlock;
  /** What is being calculated, one step at a time. */
  readonly calculation: readonly SummaryBlock[];
}
export interface TestResult extends CalibrationResult {
  readonly summary: TestSummary;
  readonly steps: readonly CalculationStep[];
  readonly warning?: string | null;
}
