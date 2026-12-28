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
  assert.equal(texNumber(1.5e-7), String.raw`1.5000 \times 10^{-7}`);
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
  ]) {
    for (const tail of TAILS) {
      const blocks = [{}, inputs].map((data) => {
        const { assumptions, extreme, calculation } = run(id, data, tail).summary;
        return [assumptions, extreme, ...calculation];
      });
      const general = blocks.map((list) => list.map(({ text, formula }) => [text, formula]));
      assert.deepEqual(general[0], general[1]);
      assert.notDeepEqual(blocks[0], blocks[1]);
    }
  }
});
