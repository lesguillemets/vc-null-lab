import assert from "node:assert/strict";
import { test } from "node:test";
import { chiSquareDensity, fDensity, studentDensity } from "../docs/js/core/distributions.js";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { share, tailConditions, texNumber } from "../docs/js/core/summary.js";
import { TAILS } from "../docs/js/core/types.js";
import { getTest, tests } from "../docs/js/tests/index.js";
import { chiSquareCurve, fCurve, studentCurve } from "../docs/js/tests/summaries.js";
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
    ["one-z", {}],
    ["one-z", { sigma: "0.00001", mu: "-5" }],
    ["paired", {}],
    ["welch", {}],
    ["welch", { a: "1,1,1", b: "2,3" }],
    ["pooled", {}],
    ["variance", {}],
    ["variance", { a: "5,5,5" }],
    ["variance", { a: "5,6" }],
    ["f-variance", {}],
    ["f-variance", { a: "1,2", b: "1,2,3,4" }],
    ["anova", {}],
    ...tests.map((definition) => [definition.id, {}]),
    ["mcnemar", { b: "0", c: "0" }],
    ["mcnemar", { b: "500", c: "0" }],
    ["pearson-chi", { table: "10, 20\n20, 10" }],
    ["gof", { counts: "10, 20", probs: "0.5, 0.5" }],
    ["pearson-r", { x: "1,2,3", y: "1,3,2" }],
    ["spearman", { x: "1,2,3", y: "1,1,2" }],
    ["regression", { beta: "-0.5" }],
    ["mann-whitney", { a: "1,1", b: "1,1" }],
    ["wilcoxon", { a: "1,2", b: "2,2" }],
    ["sign", { a: "1,2", b: "2,2" }],
    ["permutation", { a: "1,1", b: "1,1" }],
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
    ["one-z", { n: "9", m: "4.7", mu: "4", sigma: "2" }],
    ["paired", { a: "1,2,3,5", b: "2,2,5,4", mu: "1" }],
    ["welch", { a: "1,2,4", b: "3,5,6,9" }],
    ["pooled", { a: "1,2,4", b: "3,5,6,9" }],
    ["variance", { a: "1,2,4", sigma: "2" }],
    ["f-variance", { a: "1,2,4", b: "3,5,6,9" }],
    ["anova", { a: "1,2,4", b: "3,5,6,9", c: "2,2,3" }],
    ["mcnemar", { b: "3", c: "5" }],
    ["pearson-chi", { table: "10, 20\n20, 15" }],
    ["gof", { counts: "10, 25", probs: "0.5, 0.5" }],
    ["pearson-r", { x: "1,2,3,4", y: "1,3,2,5" }],
    ["spearman", { x: "1,2,3,4", y: "1,3,2,4" }],
    ["regression", { x: "1,2,3,4", y: "1,3,2,5", beta: "1" }],
    ["mann-whitney", { a: "1,4,6", b: "2,3" }],
    ["wilcoxon", { a: "1,2,3", b: "2,5,1" }],
    ["sign", { a: "1,2,3", b: "2,5,1" }],
    ["kruskal", { a: "1,2,4", b: "3,5,6,9", c: "2,2,3" }],
    ["permutation", { a: "1,4,6", b: "2,3" }],
  ]) {
    for (const tail of TAILS) {
      const blocks = [{}, inputs].map((data) => {
        const { assumptions, nullHypothesis, extreme, calculation } = run(id, data, tail).summary;
        return [assumptions, nullHypothesis, extreme, ...calculation];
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

test("the printed reference curves are the densities behind the p-values", () => {
  /** Evaluate the printed TeX of a density at u. */
  const evaluate = (tex, u) =>
    tex
      .split(String.raw`(u) \approx `)[1]
      .replace(String.raw`\left`, String.raw`\,\left`)
      .split(String.raw`\,`)
      .filter((factor) => factor.trim() !== "")
      .map((factor) => {
        if (factor === "e^{-u/2}") return Math.exp(-u / 2);
        if (factor === "u") return u;
        const power = factor.match(/^u\^\{(.*)\}$/);
        if (power) return u ** Number(power[1]);
        const bracket = factor.match(
          /^\\left\(1\+\\frac\{(?:u\^2|(\d+)u)\}\{(.*)\}\\right\)\^\{(.*)\}$/,
        );
        if (bracket) {
          const [, slope, df, exponent] = bracket;
          return (1 + (slope ? slope * u : u * u) / df) ** Number(exponent);
        }
        const value = Number(factor.replace(/ \\times 10\^\{(.*)\}/, "e$1"));
        assert.ok(Number.isFinite(value), `Unread factor: ${factor}`);
        return value;
      })
      .reduce((product, factor) => product * factor, 1);
  const close = (a, b, label) => assert.ok(Math.abs(a / b - 1) < 0.006, `${label}: ${a} ≠ ${b}`);
  for (const u of [0.4, 1.7, 3]) {
    for (const df of [1, 5, 9.75, 30])
      close(evaluate(studentCurve("", df).value, u), studentDensity(u, df), `t ${df}`);
    for (const df of [1, 2, 4, 7])
      close(evaluate(chiSquareCurve("", df).value, u), chiSquareDensity(u, df), `chi ${df}`);
    for (const [a, b] of [
      [5, 5],
      [2, 15],
      [4, 9],
      [1, 3],
    ])
      close(evaluate(fCurve("", a, b).value, u), fDensity(u, a, b), `F ${a},${b}`);
  }
});

test("equal-tailed regions cut off the same area on both sides", () => {
  for (const id of ["variance", "f-variance"]) {
    const { summary, distribution, pValue, statistic } = run(id, {}, "two");
    const [low, high] = distribution.cuts;
    assert.ok(Math.min(Math.abs(low - statistic), Math.abs(high - statistic)) < 1e-6);
    const area = (from, to) => {
      const h = (to - from) / 20000;
      let total = 0;
      for (let i = 0; i < 20000; i++) total += distribution.pdf(from + (i + 0.5) * h) * h;
      return total;
    };
    assert.ok(Math.abs(area(0, low) - pValue / 2) < 1e-4, id);
    assert.ok(Math.abs(1 - area(0, high) - pValue / 2) < 1e-4, id);
    assert.match(summary.extreme.value, /or/);
  }
});

test("Kruskal–Wallis: the rank-variance form equals the tie-corrected statistic", () => {
  const groups = [
    [5, 6, 7, 7, 5, 6],
    [7, 8, 7, 9, 8, 8],
    [5, 4, 6, 4, 5, 6],
  ];
  const all = groups.flat();
  const rank = (x) => all.filter((y) => y < x).length + (all.filter((y) => y === x).length + 1) / 2;
  const centre = (all.length + 1) / 2;
  const variance = all.reduce((s, x) => s + (rank(x) - centre) ** 2, 0) / (all.length - 1);
  const h =
    groups.reduce((s, g) => {
      const meanRank = g.reduce((t, x) => t + rank(x), 0) / g.length;
      return s + g.length * (meanRank - centre) ** 2;
    }, 0) / variance;
  assert.ok(Math.abs(run("kruskal", {}, "greater").statistic - h) < 1e-10);
});

test("assumptions and the null hypothesis are stated separately", () => {
  for (const definition of tests) {
    const { assumptions, nullHypothesis } = run(definition.id, {}, "two").summary;
    assert.doesNotMatch(`${assumptions.text} ${assumptions.formula}`, /H_0/, definition.id);
    assert.match(nullHypothesis.formula, /^H_0\\colon /, definition.id);
  }
});

test("summaries retain the null parameters used in the calculation", () => {
  const gof = run("gof", { counts: "10000000,10000000", probs: "0.5004,0.4996" }, "two");
  assert.ok(gof.statistic > 12);
  assert.ok(gof.summary.nullHypothesis.value.endsWith("(0.5004, 0.4996)"));

  const coin = run("binomial", { n: "500", x: "499", p0: "0.9999999" }, "two");
  assert.equal(coin.distribution.name, "Binomial(500, 0.9999999)");
  assert.ok(coin.summary.nullHypothesis.value.endsWith("0.9999999"));
  assert.ok(coin.summary.calculation[0].value.includes("0.9999999^{499}"));
  assert.ok(coin.steps[1].value.includes("0.9999999"));

  for (const [id, key] of [
    ["one-z", "mu"],
    ["one-t", "mu"],
    ["paired", "mu"],
    ["variance", "sigma"],
    ["regression", "beta"],
  ]) {
    const result = run(id, { [key]: "1.0000001" }, "two");
    assert.ok(result.summary.nullHypothesis.value.endsWith("1.0000001"), id);
  }
});

test("near-perfect correlations stay inside the range of the t transformation", () => {
  for (const sign of [1, -1]) {
    const x = [1, 2, 3, 4, 5];
    const y = [1, 2, 3, 4, 5.001].map((v) => sign * v);
    const result = run("pearson-r", { x: x.join(), y: y.join() }, "two");
    const r = Number(result.summary.extreme.value.match(/r .*?(-?0\.\d+)/)[1]);
    const t = r * Math.sqrt((x.length - 2) / (1 - r ** 2));
    assert.ok(Math.abs(t / result.statistic - 1) < 0.01);
    assert.doesNotMatch(result.steps[2].value, /1-(?:1|\(-1\))\^2/);
  }
});
