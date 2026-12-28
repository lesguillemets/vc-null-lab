import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultInputs } from "../docs/js/core/inputs.js";
import { tests } from "../docs/js/tests/index.js";
import { displayMath, inlineMath, proseMath } from "../docs/js/ui/math.js";

test("fractions, roots, scripts and accents become MathML structure", () => {
  assert.equal(
    inlineMath(String.raw`\frac{a}{2}`),
    "<math><mfrac><mrow><mi>a</mi></mrow><mrow><mn>2</mn></mrow></mfrac></math>",
  );
  assert.match(inlineMath(String.raw`\binom{n}{k}`), /<mfrac linethickness="0">/);
  assert.match(inlineMath(String.raw`\sqrt{n}`), /<msqrt><mrow><mi>n<\/mi><\/mrow><\/msqrt>/);
  assert.match(inlineMath("s_1^2"), /<msubsup><mi>s<\/mi><mn>1<\/mn><mn>2<\/mn><\/msubsup>/);
  assert.match(inlineMath(String.raw`\hat{p}_1`), /<msub><mover>/);
  assert.match(inlineMath(String.raw`\sum_{i=1}^n X_i`), /<munderover><mo>∑<\/mo>/);
  assert.match(inlineMath("a<b"), /<mo>&lt;<\/mo>/);
});

test("line breaks, wrap points and inline prose", () => {
  const html = displayMath(String.raw`a \quad b \\ c`);
  assert.equal(html.match(/class="math-line"/g).length, 2);
  assert.equal(html.match(/<math /g).length, 3);
  assert.equal(proseMath("if $a$ then"), "if <math><mi>a</mi></math> then");
  assert.equal(proseMath("so ($a$)."), 'so <span class="nowrap">(<math><mi>a</mi></math>).</span>');
});

test("malformed formulas are rejected", () => {
  for (const tex of [
    String.raw`\unknown`,
    String.raw`\frac{a}`,
    "{a",
    "a}",
    "a_1_2",
    "a₁",
    String.raw`\left(a`,
    String.raw`a\right)`,
    "x_",
  ]) {
    assert.throws(() => inlineMath(tex), /in formula/, tex);
  }
});

test("every authored formula converts to balanced MathML", () => {
  for (const definition of tests) {
    const formulas = [
      definition.statisticFormula,
      definition.distributionFormula,
      ...(definition.tails ? Object.values(definition.pValueFormula) : [definition.pValueFormula]),
    ];
    const prose = [
      definition.model,
      ...definition.assumptions,
      definition.nullHypothesis,
      definition.alternative,
      definition.derivation,
      definition.note,
    ];
    for (const tail of definition.tails ? ["two", "greater", "less"] : ["greater"]) {
      const result = definition.calculate(defaultInputs(definition), tail);
      formulas.push(...result.steps.map((step) => step.formula));
      prose.push(...result.steps.flatMap((step) => [step.label, step.explanation, step.value]));
      {
        const { reading, assumptions, nullHypothesis, extreme, calculation } = result.summary;
        prose.push(reading);
        const blocks = [assumptions, nullHypothesis, extreme, ...calculation];
        blocks.push(...blocks.flatMap((block) => block.detail?.blocks ?? []));
        for (const { text, formula, value } of blocks) {
          prose.push(text);
          if (formula) formulas.push(formula);
          if (value) formulas.push(value);
        }
      }
    }
    for (const text of prose) {
      const outside = text.split("$").filter((_, i) => i % 2 === 0);
      assert.doesNotMatch(
        outside.join(" "),
        /[₀-₉ₐ-ₜᵢⱼ⁰-⁹√∼≤≥≠−αβθμνπρστχ]/u,
        `Plain maths: ${text}`,
      );
    }
    const rendered = [...formulas.map(displayMath), ...prose.map(proseMath)];
    for (const html of rendered) {
      const open = [];
      for (const [, slash, tag] of html.matchAll(/<(\/?)([a-z]+)[^>]*>/g)) {
        if (slash) assert.equal(open.pop(), tag, html);
        else open.push(tag);
      }
      assert.equal(open.length, 0, html);
      assert.doesNotMatch(html, /[\\$]/, `${definition.id}: unconverted TeX`);
    }
  }
});
