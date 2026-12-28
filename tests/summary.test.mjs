import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { share, tailConditions, texNumber } from "../docs/js/core/summary.js";
import { TAILS } from "../docs/js/core/types.js";
import { getTest } from "../docs/js/tests/index.js";
import { resultView } from "../docs/js/ui/views.js";

const run = (id, inputs, tail) => {
  const definition = getTest(id);
  return definition.calculate({ ...defaultInputs(definition), ...inputs }, tail);
};

test("numbers and shares read naturally", () => {
  assert.equal(texNumber(1.5e-7), String.raw`1.5 \times 10^{-7}`);
  assert.equal(share(0.2427), "about 24%");
  assert.equal(share(0.998), "more than 99%");
  assert.equal(share(1), "100%");
  assert.equal(share(0), "less than 0.01%");
});

test("Fisher: the stated extreme splits are exactly those summed", () => {
  const conditions = (inputs, tail) =>
    tailConditions(run("fisher", inputs, tail).distribution.points);
  assert.deepEqual(conditions({}, "two"), [String.raw`k \le 10`, String.raw`k \ge 20`]);
  assert.deepEqual(conditions({}, "greater"), [String.raw`k \ge 20`]);
  assert.deepEqual(conditions({}, "less"), [String.raw`k \le 20`]);
  assert.deepEqual(conditions({ x1: "15", x2: "15" }, "two"), []);
});

test("summaries render for every tail and for boundary data", () => {
  const cases = [
    ["one-t", {}],
    ["one-t", { mu: "-3.5" }],
    ["one-t", { a: "1,2,3", mu: "2" }],
    ["one-t", { a: "1,1.0001", mu: "90000" }],
    ["fisher", {}],
    ["fisher", { x1: "0", x2: "0" }],
    ["fisher", { x1: "30", x2: "30" }],
    ["fisher", { x1: "30", x2: "0" }],
    ["fisher", { n1: "500", x1: "250", n2: "500", x2: "250" }],
    ["fisher", { n1: "500", x1: "500", n2: "500", x2: "0" }],
    ["binomial", {}],
    ["binomial", { x: "0", p0: "0" }],
    ["binomial", { x: "20", p0: "0" }],
    ["binomial", { x: "3", p0: "0.00001" }],
    ["binomial", { n: "500", x: "250" }],
    ["two-prop", {}],
    ["two-prop", { x1: "15", x2: "15" }],
    ["two-prop", { n1: "500", x1: "500", n2: "500", x2: "0" }],
    ["coin-lrt", {}],
    ["coin-lrt", { x1: "15", x2: "15" }],
    ["coin-lrt", { x1: "0", x2: "0" }],
  ];
  for (const [id, inputs] of cases) {
    for (const tail of TAILS) {
      const { summary } = resultView(run(id, inputs, tail));
      assert.match(summary, /What we are calculating/);
      assert.doesNotMatch(summary, /NaN|undefined|Infinity|[\\$]/);
    }
  }
});

test("the general formulas do not depend on the data, only the evaluations do", () => {
  for (const [id, inputs] of [
    ["one-t", { a: "1,2,4,8", mu: "3" }],
    ["fisher", { n1: "12", x1: "3", n2: "9", x2: "7" }],
    ["binomial", { n: "12", x: "3", p0: "0.3" }],
    ["two-prop", { n1: "12", x1: "3", n2: "9", x2: "7" }],
    ["coin-lrt", { n1: "12", x1: "3", n2: "9", x2: "7" }],
  ]) {
    for (const tail of TAILS) {
      const blocks = [{}, inputs].map((data) => {
        const { assumptions, extreme, calculation } = run(id, data, tail).summary;
        return [assumptions, extreme, ...calculation];
      });
      const symbolic = ({ text, formula, detail }) => [
        text,
        formula,
        detail?.title,
        detail?.blocks.map(symbolic),
      ];
      const general = blocks.map((list) => list.map(symbolic));
      assert.deepEqual(general[0], general[1]);
      assert.notDeepEqual(blocks[0], blocks[1]);
    }
  }
});

test("a density that is unbounded at 0 does not flatten the plotted tail", () => {
  const { html } = resultView(run("coin-lrt", { x1: "17", x2: "13" }, "greater"));
  const tail = html.match(/<path d="([^"]*)" fill="#c85039"/)[1];
  const heights = [...tail.matchAll(/L [\d.]+ ([\d.]+)/g)].map((match) => 218 - Number(match[1]));
  assert.ok(Math.max(...heights) > 60, "The shaded tail is visible");
  assert.match(html, /cut off at the top/);
  assert.doesNotMatch(resultView(run("one-t", {}, "two")).html, /cut off at the top/);
});
