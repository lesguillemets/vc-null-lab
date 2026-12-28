import { defaultInputs, type RawInputs, type StatisticalTest } from "../core/inputs.js";
import type { Tail } from "../core/types.js";
import { getTest } from "../tests/index.js";

export const COIN_METHODS = [
  { id: "two-prop", label: "Pooled score statistic" },
  { id: "fisher", label: "Condition on total heads" },
  { id: "coin-lrt", label: "Compare maximised likelihoods" },
] as const;
export const isCoinTest = (id: string): boolean => COIN_METHODS.some((method) => method.id === id);

export interface TestState {
  readonly inputs: RawInputs;
  tail: Tail;
}

/** Browser-session state, isolated from calculation and view construction. */
export class LabState {
  private readonly states = new Map<string, TestState>();
  private readonly sharedCoins: RawInputs;
  constructor() {
    const example = getTest("two-prop");
    if (!example) throw new Error("Two-proportion test is missing from the catalogue.");
    this.sharedCoins = defaultInputs(example);
  }
  get(test: StatisticalTest): TestState {
    let entry = this.states.get(test.id);
    if (!entry) {
      entry = { inputs: defaultInputs(test), tail: "two" };
      this.states.set(test.id, entry);
    }
    if (isCoinTest(test.id)) Object.assign(entry.inputs, this.sharedCoins);
    return entry;
  }
  setField(test: StatisticalTest, key: string, value: string): void {
    if (!test.fields.some((field) => field.key === key)) return;
    if (isCoinTest(test.id)) this.sharedCoins[key] = value;
    this.get(test).inputs[key] = value;
  }
  setTail(test: StatisticalTest, tail: Tail): void {
    this.get(test).tail = tail;
  }
  reset(test: StatisticalTest): void {
    const inputs = defaultInputs(test);
    if (isCoinTest(test.id)) Object.assign(this.sharedCoins, inputs);
    this.states.set(test.id, { inputs, tail: "two" });
  }
}
