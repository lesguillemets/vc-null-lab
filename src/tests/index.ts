import type { StatisticalTest } from "../core/inputs.js";
import { associationTests } from "./association.js";
import { meansTests } from "./means.js";
import { proportionsTests } from "./proportions.js";
import { ranksTests } from "./ranks.js";
export const tests: readonly StatisticalTest[] = [
  ...proportionsTests,
  ...meansTests,
  ...associationTests,
  ...ranksTests,
];
export function getTest(id: string): StatisticalTest | undefined {
  return tests.find((test) => test.id === id);
}
