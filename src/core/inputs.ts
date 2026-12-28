import type { CalculationMethod, Tail, TestGroup, TestResult } from "./types.js";

interface BaseField<K extends string, V> {
  readonly key: K;
  readonly label: string;
  readonly value: V;
  readonly help: string;
}
export interface NumberField<K extends string = string> extends BaseField<K, number> {
  readonly type: "number";
  readonly min: number;
  readonly max: number;
  readonly step: number;
}
export interface TextField<K extends string = string> extends BaseField<K, string> {
  readonly type: "textarea";
}
export type Field = NumberField | TextField;
export type InputValues<F extends readonly Field[]> = {
  [E in F[number] as E["key"]]: E extends NumberField ? number : string;
};
export type RawInputs = Record<string, string>;

export function numberField<K extends string>(
  key: K,
  label: string,
  value: number,
  min: number,
  max: number,
  step = 1,
  help = "",
): NumberField<K> {
  return { key, label, value, min, max, step, help, type: "number" };
}
export function textField<K extends string>(
  key: K,
  label: string,
  value: string,
  help = "",
): TextField<K> {
  return { key, label, value, help, type: "textarea" };
}

/** Explanations and inputs; no DOM dependencies. Formulas use the TeX subset of ui/math.ts;
 * all other prose is trusted HTML with `$…$` formulas, except the plain-text names and question. */
export interface TestMetadata {
  readonly id: string;
  readonly group: TestGroup;
  readonly method: CalculationMethod;
  readonly name: string;
  readonly short: string;
  readonly badge: string;
  readonly ref: string;
  readonly tails?: boolean;
  readonly question: string;
  readonly model: string;
  readonly assumptions: readonly string[];
  readonly nullHypothesis: string;
  readonly alternative: string;
  readonly statisticFormula: string;
  readonly derivation: string;
  readonly distributionFormula: string;
  /** One formula per alternative, or a single one for right-tail discrepancy tests. */
  readonly pValueFormula: string | Readonly<Record<Tail, string>>;
  readonly note: string;
}
interface TestSpec<F extends readonly Field[]> extends TestMetadata {
  readonly fields: F;
  readonly compute: (inputs: InputValues<F>, tail: Tail) => TestResult;
}
/** Public boundary: all test definitions accept validated raw form inputs, regardless of schema. */
export interface StatisticalTest extends TestMetadata {
  readonly fields: readonly Field[];
  readonly calculate: (inputs: Readonly<RawInputs>, tail: Tail) => TestResult;
}

/** The only type assertion at the schema boundary. Every field is runtime-validated first. */
function parseInputs<F extends readonly Field[]>(
  fields: F,
  raw: Readonly<RawInputs>,
): InputValues<F> {
  const parsed: Record<string, number | string> = {};
  for (const field of fields) {
    const text = raw[field.key];
    if (typeof text !== "string") {
      throw new Error(`${field.label}: input is missing.`);
    }
    if (field.type === "textarea") {
      parsed[field.key] = text;
      continue;
    }
    if (text.trim() === "") {
      throw new Error(`${field.label}: enter a number.`);
    }
    const value = Number(text);
    if (
      !Number.isFinite(value) ||
      value < field.min ||
      value > field.max ||
      (field.step === 1 && !Number.isInteger(value))
    ) {
      throw new Error(
        field.label +
          ": enter " +
          (field.step === 1 ? "an integer" : "a number") +
          " from " +
          field.min +
          " to " +
          field.max +
          ".",
      );
    }
    parsed[field.key] = value;
  }
  return parsed as InputValues<F>;
}
export function defineTest<const F extends readonly Field[]>(spec: TestSpec<F>): StatisticalTest {
  const { compute, ...metadata } = spec;
  return {
    ...metadata,
    calculate(raw, tail) {
      const result = compute(parseInputs(spec.fields, raw), spec.tails ? tail : "greater");
      if (
        !Number.isFinite(result.statistic) ||
        !Number.isFinite(result.pValue) ||
        result.pValue < 0 ||
        result.pValue > 1 + 1e-8
      ) {
        throw new Error("The statistic or probability is numerically undefined for these data.");
      }
      return result;
    },
  };
}
export function defaultInputs(test: StatisticalTest): RawInputs {
  return Object.fromEntries(test.fields.map((field) => [field.key, String(field.value)]));
}
