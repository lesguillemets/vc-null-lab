import { associationTests } from "./association.js";
import { meansTests } from "./means.js";
import { proportionsTests } from "./proportions.js";
import { ranksTests } from "./ranks.js";
export const tests = [
    ...proportionsTests,
    ...meansTests,
    ...associationTests,
    ...ranksTests,
];
export function getTest(id) {
    return tests.find((test) => test.id === id);
}
