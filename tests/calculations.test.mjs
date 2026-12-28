import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { normalSurvival, studentSurvival } from "../docs/js/core/distributions.js";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { decimalDifference, mean, ranks, variance } from "../docs/js/core/statistics.js";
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

function calculate(id, inputs, tail = "two") {
  const definition = getTest(id);
  return definition.calculate({ ...defaultInputs(definition), ...inputs }, tail);
}

test("decimal differences and constant means carry no binary residue", () => {
  assert.equal(decimalDifference(0.3, 0.2), 0.1);
  assert.equal(decimalDifference(1000000.3, 1000000.2), 0.1);
  assert.equal(decimalDifference(3e-9, 2e-9), 1e-9);
  assert.equal(decimalDifference(5, 7), -2);
  assert.equal(mean([0.1, 0.1, 0.1]), 0.1);
  assert.equal(variance([0.1, 0.1, 0.1]), 0);
});

test("signed-rank ties do not depend on the unit of measurement", () => {
  const a = [1, 2, 5, 9, 4];
  const b = [2, 3, 6, 7, 7];
  for (const tail of ["two", "greater", "less"]) {
    const expected = calculate("wilcoxon", { a: a.join(), b: b.join() }, tail);
    for (const exponent of [-1, -2, -9, 3]) {
      const scale = (values) => values.map((x) => `${x}e${exponent}`).join();
      const result = calculate("wilcoxon", { a: scale(a), b: scale(b) }, tail);
      assert.equal(result.statistic, expected.statistic);
      assert.equal(result.pValue, expected.pValue);
    }
  }
});

test("constant decimal data are rejected like constant integers", () => {
  const a = "0.1, 0.1, 0.1";
  const b = "0.7, 0.7, 0.7";
  const cases = [
    ["paired", { a: "1, 2, 3, 4", b: "1.1, 2.1, 3.1, 4.1" }],
    ["one-t", { a }],
    ["welch", { a, b }],
    ["pooled", { a, b }],
    ["f-variance", { a }],
    ["anova", { a, b, c: "0.3, 0.3, 0.3" }],
    ["pearson-r", { x: a, y: "1, 2, 4" }],
    ["regression", { x: a, y: "1, 2, 4" }],
    ["regression", { x: "1, 2, 3, 4", y: "100000.1, 200000.2, 300000.3, 400000.4" }],
  ];
  for (const [id, inputs] of cases) {
    assert.throws(() => calculate(id, inputs), /varia|vary|standard error/i, id);
  }
});

test("regression accepts small-scale outcomes with real residual variation", () => {
  const x = "1, 2, 3, 4, 5";
  const unit = calculate("regression", { x, y: "1, 3, 2, 5, 4" });
  const tiny = calculate("regression", { x, y: "1e-13, 3e-13, 2e-13, 5e-13, 4e-13" });
  close(tiny.pValue, unit.pValue, 1e-9);
});

test("the permutation p-value does not depend on the units or origin of the data", () => {
  const definition = getTest("permutation");
  const a = [4, 6, 7, 8, 10];
  const b = [2, 4, 4, 5, 7];
  const run = (transform, tail) =>
    definition.calculate({ a: a.map(transform).join(","), b: b.map(transform).join(",") }, tail);
  for (const tail of ["two", "greater", "less"]) {
    const expected = run((x) => x, tail);
    for (const transform of [(x) => `${x}e-9`, (x) => `${x}e6`, (x) => 1000000 + x / 1000]) {
      const result = run(transform, tail);
      close(result.pValue, expected.pValue);
      assert.equal(result.distribution.points.length, expected.distribution.points.length);
    }
  }
});

test("large mean differences do not turn nearby permutations into ties", () => {
  const a = "900000000,900000000,900000000,1";
  const b = "-900000000,-900000000,-900000000,0";
  // Only the four largest values maximise T. Swapping 1 and 0 lowers T by 0.5.
  close(calculate("permutation", { a, b }, "two").pValue, 2 / 70);
  close(calculate("permutation", { a, b }, "greater").pValue, 1 / 70);
  close(calculate("permutation", { a: b, b: a }, "less").pValue, 1 / 70);
});
