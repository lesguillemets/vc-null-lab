/** Model and result types shared by test definitions, calibration and UI. */
export type Tail = "two" | "greater" | "less";
export const TAILS: readonly Tail[] = ["two", "greater", "less"];

export type TestGroup =
  | "Proportions & counts"
  | "Means & variances"
  | "Association & regression"
  | "Ranks & randomisation";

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
  readonly explanation: string;
  /** Trusted authored symbolic expression in the TeX subset of ui/math.ts. */
  readonly formula: string;
  /** Numerical evaluation derived from the live inputs (rendered as escaped text). */
  readonly value: string;
}
export interface TestResult extends CalibrationResult {
  readonly steps: readonly CalculationStep[];
  readonly warning?: string | null;
}
