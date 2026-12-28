import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { normalSurvival, studentSurvival } from "../docs/js/core/distributions.js";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { ranks, variance } from "../docs/js/core/statistics.js";
import { getTest, tests } from "../docs/js/tests/index.js";

const fixtures = JSON.parse(
  readFileSync(new URL("./fixtures/v0.1-results.json", import.meta.url), "utf8"),
);
function close(a, b, tolerance = 1e-12) {
  assert.ok(
    Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)),
    `Expected ${b}, received ${a}`,
  );
}

test("catalogue retains all 23 unique tests", () => {
  assert.equal(tests.length, 23);
  assert.equal(new Set(tests.map((t) => t.id)).size, tests.length);
});

for (const fixture of fixtures) {
  for (const [tail, expected] of Object.entries(fixture.results)) {
    test(`${fixture.id}: ${fixture.name}, ${tail}`, () => {
      const definition = getTest(fixture.id);
      assert.ok(definition);
      const result = definition.calculate(fixture.inputs, tail);
      close(result.statistic, expected.statistic);
      close(result.pValue, expected.pValue);
      assert.ok(Number.isFinite(result.statistic));
      assert.ok(result.pValue >= 0 && result.pValue <= 1);
      assert.ok(result.steps.length > 0);
      if (result.distribution.kind === "discrete") {
        const points = result.distribution.points;
        close(
          points.reduce((total, point) => total + point.p, 0),
          1,
          1e-9,
        );
        close(
          points.filter((point) => point.tail).reduce((total, point) => total + point.p, 0),
          result.pValue,
          1e-9,
        );
      }
    });
  }
}

test("common numerical primitives", () => {
  close(normalSurvival(0), 0.5);
  close(normalSurvival(1.96), 0.024997895148220435);
  close(studentSurvival(1, 1), 0.25);
  assert.deepEqual(ranks([5, 1, 5, 3]), [3.5, 1, 3.5, 2]);
  close(variance([1, 2, 3]), 1);
});

test("reject invalid inputs at the typed schema boundary", () => {
  const binomial = getTest("binomial");
  const raw = defaultInputs(binomial);
  assert.throws(() => binomial.calculate({ ...raw, n: "" }, "two"), /enter a number/i);
  assert.throws(() => binomial.calculate({ ...raw, n: "2.5" }, "two"), /integer/i);
  assert.throws(() => binomial.calculate({ ...raw, p0: "2" }, "two"), /from 0 to 1/i);
  assert.throws(() => binomial.calculate({ ...raw, x: "21" }, "two"), /heads cannot exceed/i);
  assert.throws(() => binomial.calculate({}, "two"), /missing/i);
  const paired = getTest("paired");
  assert.throws(
    () => paired.calculate({ ...defaultInputs(paired), b: "1, 2" }, "two"),
    /same number/i,
  );
});

test("discrepancy tests always use the right tail", () => {
  const anova = getTest("anova");
  const result = anova.calculate(defaultInputs(anova), "less");
  assert.equal(result.distribution.tail, "greater");
});
