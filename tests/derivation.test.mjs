import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { getTest } from "../docs/js/tests/index.js";
import { resultView } from "../docs/js/ui/views.js";

function lastStep(id, tail = "two", overrides = {}) {
  const definition = getTest(id);
  assert.ok(definition);
  const result = definition.calculate({ ...defaultInputs(definition), ...overrides }, tail);
  return { step: result.steps.at(-1), result };
}

test("continuous symmetric event changes with the selected alternative", () => {
  const two = lastStep("one-t").step;
  const greater = lastStep("one-t", "greater").step;
  const less = lastStep("one-t", "less").step;
  assert.match(two.formula, /\|T\| ≥ \|t<sub>obs<\/sub>\|/);
  assert.match(two.formula, /2 ∫/);
  assert.match(greater.formula, /T ≥ t<sub>obs<\/sub>/);
  assert.match(less.formula, /T ≤ t<sub>obs<\/sub>/);
  assert.doesNotMatch(greater.formula, /2 ∫/);
  assert.doesNotMatch(less.formula, /2 ∫/);
});

test("approximate reference is distinct from an exact pivot", () => {
  const score = lastStep("two-prop").step;
  const student = lastStep("one-t").step;
  assert.match(score.formula, /p ≈ P<sub>ref<\/sub>/);
  assert.match(score.explanation, /approximates the finite-sample statistic/);
  assert.match(student.formula, /p = P₀/);
});

test("exact discrete probability ordering is not two-sided distance ordering", () => {
  const binomial = lastStep("binomial", "two", { p0: "0.2" }).step;
  const fisher = lastStep("fisher").step;
  const sign = lastStep("sign").step;
  assert.match(binomial.formula, /m₀\(k\) ≤ m₀\(k<sub>obs<\/sub>\)/);
  assert.match(fisher.formula, /K₁ = k \| M=m/);
  assert.match(sign.formula, /\|k − \(m\/2\)\|/);
  assert.match(lastStep("fisher", "less").step.formula, /k ≤ k<sub>obs<\/sub>/);
});

test("asymmetric two-sided F and chi-square references use equal tail areas", () => {
  for (const id of ["variance", "f-variance"]) {
    assert.match(lastStep(id).step.formula, /2 min/);
    assert.match(lastStep(id, "less").step.formula, /≤/);
    assert.doesNotMatch(lastStep(id, "greater").step.formula, /2 min/);
  }
});

test("randomisation walkthrough counts assignments, not distinct statistic values", () => {
  const { step, result } = lastStep("permutation");
  const match = step.value.match(/p = (\d+)\/(\d+) =/);
  assert.ok(match);
  assert.ok(Math.abs(Number(match[1]) / Number(match[2]) - result.pValue) < 1e-12);
});

test("edited inputs update numerical evaluation but not the symbolic argument", () => {
  const a = lastStep("two-prop", "two");
  const b = lastStep("two-prop", "two", { x1: "18" });
  assert.equal(a.step.formula, b.step.formula);
  assert.notEqual(a.step.value, b.step.value);
  assert.notEqual(a.result.pValue, b.result.pValue);
  assert.match(resultView(b.result).steps, /Symbolic expression/);
  assert.match(resultView(b.result).steps, /With these data/);
});
