import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { TAILS } from "../docs/js/core/types.js";
import { getTest, tests } from "../docs/js/tests/index.js";
import { displayMath, proseMath } from "../docs/js/ui/math.js";
import { LabState } from "../docs/js/ui/state.js";
import {
  coinComparison,
  navigation,
  overview,
  pValueRow,
  resultView,
  testPage,
} from "../docs/js/ui/views.js";

test("overview and search use the full catalogue", () => {
  assert.match(overview(), /23 tests/);
  for (const definition of tests) assert.ok(overview().includes(`href="#${definition.id}"`));
  assert.match(navigation("Fisher", "fisher"), /aria-current="page"/);
  assert.match(navigation("not-a-test", "overview"), /No matching tests/);
});

for (const definition of tests) {
  test(`${definition.id}: test view and all supported plots`, () => {
    const inputs = defaultInputs(definition);
    const page = testPage(definition, { inputs, tail: "two" });
    assert.match(page, /id="reset"/);
    assert.match(page, /id="result"/);
    assert.match(page, /From data to p-value/);
    assert.match(page, /At a glance/);
    assert.ok(page.includes(proseMath(definition.note)), "The caveats stay on the page");
    for (const tail of definition.tails ? TAILS : ["greater"]) {
      const result = definition.calculate(inputs, tail);
      const { html, steps } = resultView(result);
      assert.ok(result.steps.length >= 4);
      for (const step of result.steps) {
        assert.ok(step.explanation.length >= 70, "Step explains why the calculation is justified");
        assert.match(
          displayMath(step.formula),
          /<mo[^>]*>[=∼≈≤≥]/u,
          "Step has a symbolic expression",
        );
        assert.ok(step.value.length > 0, "Step has a numerical evaluation");
      }
      assert.equal((steps.match(/class="worked-equation"/g) ?? []).length, result.steps.length);
      assert.equal((steps.match(/class="worked-value"/g) ?? []).length, result.steps.length);
      assert.equal((steps.match(/class="step-reason"/g) ?? []).length, result.steps.length);
      assert.doesNotMatch(steps, /NaN|undefined/);
      assert.match(html, /<svg/);
      assert.match(html, /p-value/);
      assert.doesNotMatch(html, /NaN|Infinity/);
    }
  });
}

test("coin data are shared, tails are independent and reset propagates", () => {
  const state = new LabState();
  const score = getTest("two-prop");
  const fisher = getTest("fisher");
  state.setField(score, "x1", "17");
  state.setTail(score, "less");
  assert.equal(state.get(fisher).inputs.x1, "17");
  assert.equal(state.get(fisher).tail, "two");
  assert.match(coinComparison(score, state.get(score)), /Three|three null calibrations/);
  state.reset(fisher);
  assert.equal(state.get(score).inputs.x1, "20");
  assert.equal(state.get(score).tail, "less");
});

test("user-entered HTML is escaped in a test page", () => {
  const definition = getTest("one-t");
  const inputs = defaultInputs(definition);
  inputs.a = "</textarea><script>alert('x')</script>";
  const html = testPage(definition, { inputs, tail: "two" });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;\/textarea&gt;/);
});

test("the card shows the p-value formula of the selected alternative", () => {
  for (const definition of tests) {
    const inputs = defaultInputs(definition);
    if (!definition.tails) {
      assert.equal(typeof definition.pValueFormula, "string", definition.id);
      continue;
    }
    const rows = TAILS.map((tail) => pValueRow(definition, tail));
    assert.equal(new Set(rows).size, TAILS.length, definition.id);
    TAILS.forEach((tail, i) => {
      assert.ok(testPage(definition, { inputs, tail }).includes(rows[i]), definition.id);
    });
    assert.match(rows[TAILS.indexOf("greater")], /upper tail/);
    assert.match(rows[TAILS.indexOf("less")], /lower tail/);
  }
});

test("the overview sorts every test by its kind of calculation", () => {
  const html = overview();
  const sections = html.split('id="method-').slice(1);
  assert.equal(sections.length, 4);
  for (const definition of tests) {
    const found = sections.filter((part) =>
      part.split("</section>")[0].includes(`href="#${definition.id}"`),
    );
    assert.equal(found.length, 1, definition.id);
    assert.ok(found[0].startsWith(definition.method), definition.id);
    assert.equal(
      definition.method === "approximation",
      !definition.badge.startsWith("Exact"),
      definition.id,
    );
  }
});

test("the overview example agrees with the binomial test", () => {
  const binomial = getTest("binomial");
  const inputs = defaultInputs(binomial);
  assert.deepEqual([inputs.n, inputs.x, inputs.p0], ["20", "15", "0.5"]);
  const result = binomial.calculate(inputs, "two");
  assert.equal(result.pValue.toPrecision(3), "0.0414");
  const extreme = result.distribution.points.filter((point) => point.tail).map(({ x }) => x);
  assert.deepEqual(extreme, [0, 1, 2, 3, 4, 5, 15, 16, 17, 18, 19, 20]);
});
