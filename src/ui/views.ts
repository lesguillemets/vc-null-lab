/** Pure HTML views. Mathematical prose in TestMetadata is trusted authored content;
 * data-derived values are escaped before interpolation.
 */
import type { Field, StatisticalTest } from "../core/inputs.js";
import { formatNumber as f } from "../core/statistics.js";
import { texPValue } from "../core/summary.js";
import type {
  CalculationMethod,
  SummaryBlock,
  Tail,
  TestResult,
  TestSummary,
} from "../core/types.js";
import { getTest, tests } from "../tests/index.js";
import { escapeHtml as esc } from "./html.js";
import { displayMath, proseMath } from "./math.js";
import { plot } from "./plot.js";
import { COIN_METHODS, isCoinTest, type TestState } from "./state.js";

const groups = [...new Set(tests.map((test) => test.group))];

export function navigation(query: string, active: string): string {
  const search = query.trim().toLowerCase();
  const matching = tests.filter((test) =>
    [test.name, test.short, test.ref, test.badge, test.question]
      .join(" ")
      .toLowerCase()
      .includes(search),
  );
  return `
    <a href="#overview" class="${active === "overview" ? "active" : ""}">All tests &amp; framework</a>
    ${groups
      .map((group) => {
        const items = matching.filter((test) => test.group === group);
        if (!items.length) return "";
        return `<h3>${esc(group)}</h3>${items
          .map(
            (test) => `
        <a href="#${test.id}" class="${active === test.id ? "active" : ""}" ${active === test.id ? 'aria-current="page"' : ""}>
          ${esc(test.name)}<small>${esc(test.ref)}</small>
        </a>`,
          )
          .join("")}`;
      })
      .join("")}
    ${search && matching.length === 0 ? '<p class="subtle">No matching tests.</p>' : ""}
  `;
}

function testCard(test: StatisticalTest): string {
  return `
    <a class="test-card" href="#${test.id}">
      <strong>${esc(test.name)}</strong>
      <small>${esc(test.question)}</small>
      <span class="subtle">${esc(test.badge)} · ${esc(test.ref)}</span>
    </a>
  `;
}

function overviewTable(): string {
  return `
    <details class="comparison">
      <summary>Compare all null hypotheses in one table</summary>
      <div class="table-scroll">
        <table>
          <thead><tr><th>Test</th><th>Null hypothesis</th><th>Exact or approximate</th><th>Null distribution</th></tr></thead>
          <tbody>
            ${tests
              .map(
                (test) => `
              <tr>
                <td><a href="#${test.id}">${esc(test.name)}</a></td>
                <td>${proseMath(test.nullHypothesis)}</td><td>${esc(test.badge)}</td><td>${esc(test.ref)}</td>
              </tr>
            `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </details>
  `;
}

interface Method {
  readonly id: CalculationMethod;
  readonly title: string;
  readonly text: string;
  readonly formula: string;
}
/** The four kinds of calculation, in the order the overview presents them. */
const METHODS: readonly Method[] = [
  {
    id: "sum",
    title: "Add up probabilities",
    text: "The result is a count $K$, and we can write down the probability $P_0(k)$ of every possible count. The p-value is the sum over the extreme ones.",
    formula: String.raw`p = \sum_{k \text{ extreme}} P_0(k)`,
  },
  {
    id: "share",
    title: "Count arrangements",
    text: "We take the observed values or ranks as given. Under $H_0$, every way of assigning them to groups, pairing them or giving them signs is equally likely. The p-value is the share of these arrangements that are extreme.",
    formula: String.raw`p = \frac{\text{number of extreme arrangements}}{\text{number of all arrangements}}`,
  },
  {
    id: "integral",
    title: "Integrate a density",
    text: "The data come from a normal model, so we integrate the density of a whole sample over all extreme samples. This reduces to an area under one known curve: normal, $t$, $\\chi^2$ or $F$.",
    formula: String.raw`p = \int_{\text{extreme}} f_0(u)\,du`,
  },
  {
    id: "approximation",
    title: "Approximate with a curve",
    text: "The exact probability is hard to compute, or depends on something we do not know. But it is close to an area under a known curve, usually when the samples are large, so we use that area instead.",
    formula: String.raw`p \approx \int_{\text{extreme}} f_{\text{ref}}(u)\,du`,
  },
];

/** The headings of every test page, each with one running example. */
const QUESTIONS: readonly { title: string; text: string; example: string }[] = [
  {
    title: "What we assume",
    text: "How the data arise, whether or not the null hypothesis is true.",
    example: "The 20 tosses are independent, and each has the same chance of heads, $\\theta$.",
  },
  {
    title: "Null hypothesis",
    text: "The claim we suppose to be true, only to calculate the p-value.",
    example: String.raw`The coin is fair, $H_0\colon \theta = \frac{1}{2}$.`,
  },
  {
    title: "What counts as “extreme”",
    text: "Which results count as disagreeing with $H_0$ at least as much as ours. Each test has its own rule.",
    example: String.raw`We got $k = 15$ heads. Every count that is no more probable is at least as extreme: $k \le 5$ or $k \ge 15$.`,
  },
  {
    title: "What we are calculating",
    text: "The probability of all those results together, if $H_0$ is true.",
    example: String.raw`$p = \sum_{k \le 5 \text{ or } k \ge 15} \binom{20}{k}\left(\frac{1}{2}\right)^{20} \approx 0.0414$`,
  },
];

export function overview(): string {
  return `
    <div class="hero">
      <div class="crumb">Interactive statistical reference</div>
      <h1>Where does the p-value come from?</h1>
      <p class="lede">Every p-value answers the same question: <strong>if the null hypothesis were true, how probable would a result at least as extreme as ours be?</strong> What differs from test to test is what we assume, what “extreme” means, and how the probability is calculated. This site works through these for ${tests.length} tests.</p>
    </div>
    <h2>Four things to know about any test</h2>
    <p>Every test page answers them in this order. The example here is a coin that gave 15 heads in 20 tosses.</p>
    <div class="overview-framework">
      ${QUESTIONS.map(
        ({ title, text, example }) => `
      <article>
        <h3>${title}</h3>
        <p>${proseMath(text)}</p>
        <p class="example">${proseMath(example)}</p>
      </article>`,
      ).join("")}
    </div>
    <p><a href="#binomial">See this example in full</a>, or <a href="#two-prop">compare two coins</a> with three different tests.</p>
    <h2>Four ways to calculate it</h2>
    <p>The question is always the same, but the calculation is one of four kinds. The first three give the exact probability when the assumptions hold.</p>
    ${METHODS.map(
      ({ id, title, text, formula }) => `
      <section class="group" id="method-${id}">
        <h3>${title}</h3>
        <p>${proseMath(text)}</p>
        <div class="equation">${displayMath(formula)}</div>
        <div class="test-grid">${tests
          .filter((test) => test.method === id)
          .map(testCard)
          .join("")}</div>
      </section>
    `,
    ).join("")}
    ${overviewTable()}
    <section class="section">
      <h2>Reading a p-value</h2>
      <ul>
        <li><strong>It is not the probability that ${proseMath("$H_0$")} is true.</strong> It is calculated by supposing that ${proseMath("$H_0$")} is true.</li>
        <li><strong>Two-sided does not always mean doubling a one-sided p-value.</strong> That works when the distribution is symmetric. Otherwise a test needs its own rule for what is extreme on the other side, and each page states the rule it uses.</li>
        <li><strong>${proseMath("$H_0$")} often leaves something unknown,</strong> such as ${proseMath(String.raw`$\sigma$`)} in a test of a mean. An exact test then uses a statistic whose distribution does not depend on it, or takes part of the data as given. Putting an estimate in its place does not by itself give an exact p-value.</li>
      </ul>
    </section>
    <section class="section">
      <h2>About the calculations</h2>
      <p>Tests are two-sided unless you choose otherwise. The likelihood-ratio, ${proseMath(String.raw`$\chi^2$`)} independence and goodness-of-fit tests, ANOVA and the Kruskal–Wallis test have only one direction: large values of their statistic are extreme.</p>
      <p>This is an educational project, built with AI assistance. Errors may remain. Please verify results independently before relying on them.</p>
      <p class="footnote">Calculations use double-precision arithmetic, so extremely small probabilities can round to zero.</p>
    </section>
  `;
}

function renderField(field: Field, value: string): string {
  const id = `field-${field.key}`;
  const input =
    field.type === "textarea"
      ? `<textarea id="${id}" rows="${field.key === "table" ? 3 : 2}" data-key="${field.key}">${esc(value)}</textarea>`
      : `<input type="number" inputmode="${field.step === 1 ? "numeric" : "decimal"}" id="${id}" data-key="${field.key}" min="${field.min}" max="${field.max}" step="any" value="${esc(value)}">`;
  return `
    <div class="field ${field.type === "textarea" ? "full" : ""}">
      <label for="${id}">${esc(field.label)}</label>
      ${input}
      ${field.help ? `<small>${esc(field.help)}</small>` : ""}
    </div>
  `;
}
function tailSelector(enabled: boolean, selected: Tail): string {
  if (!enabled) return '<p class="subtle" style="margin-top:14px">Right-tail discrepancy test</p>';
  const option = (value: Tail, label: string) =>
    `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`;
  return `
    <div class="tail-select">
      <label for="tail">Alternative / tail</label>
      <select id="tail">
        ${option("two", "Two-sided: different")}
        ${option("greater", "Greater: upper tail")}
        ${option("less", "Less: lower tail")}
      </select>
      <small class="subtle">Direction is defined by the stated statistic.</small>
    </div>
  `;
}
function nearbyTests(test: StatisticalTest): string {
  const index = tests.indexOf(test);
  const previous = tests[index - 1];
  const next = tests[index + 1];
  return `
    <div class="links">
      ${previous ? `<a href="#${previous.id}">Previous: ${esc(previous.name)}</a>` : '<a href="#overview">All tests</a>'}
      ${next ? `<a href="#${next.id}">Next: ${esc(next.name)}</a>` : '<a href="#overview">All tests</a>'}
    </div>
  `;
}
const TAIL_NAMES: Readonly<Record<Tail, string>> = {
  two: "two-sided",
  greater: "upper tail",
  less: "lower tail",
};
/** The p-value formula of the card, for the selected alternative. */
export function pValueRow({ pValueFormula: formula }: StatisticalTest, tail: Tail): string {
  const [label, tex] =
    typeof formula === "string"
      ? ["p-value", formula]
      : [`p-value (${TAIL_NAMES[tail]})`, formula[tail]];
  return `<h4>${label}</h4><div class="equation">${displayMath(tex)}</div>`;
}
/** The whole test in symbols, before the explanation in words. */
function glanceCard(test: StatisticalTest, tail: Tail): string {
  const row = (label: string, content: string) =>
    `<div><h4>${label}</h4><div class="equation">${content}</div></div>`;
  return `
    <section class="calc glance" aria-labelledby="glance-title">
      <h3 id="glance-title">At a glance</h3>
      <div class="glance-grid">
        <div>
          <h4>Model &amp; assumptions</h4>
          <p>${proseMath(test.model)}</p>
          <ul>${test.assumptions.map((item) => `<li>${proseMath(item)}</li>`).join("")}</ul>
        </div>
        <div class="glance-formulas">
          ${row("Hypotheses", `<p>${proseMath(test.nullHypothesis)}</p><p>${proseMath(test.alternative)}</p>`)}
          ${row("Test statistic", displayMath(test.statisticFormula))}
          ${row("Null distribution", displayMath(test.distributionFormula))}
          <div id="p-value-formula">${pValueRow(test, tail)}</div>
        </div>
      </div>
    </section>
  `;
}
export function testPage(test: StatisticalTest, state: TestState): string {
  return `
    <div class="crumb">${esc(test.group)}</div>
    <h1>${esc(test.name)}</h1>
    <p class="lede">${esc(test.question)}</p>
    <div class="tags">
      <span class="tag ${test.badge.startsWith("Exact") ? "exact" : ""}">${esc(test.badge)}</span>
      <span class="tag">Reference: ${esc(test.ref)}</span>
    </div>
    <section class="demo" aria-label="Interactive numerical example">
      <div class="demo-head">
        <h2>Interactive numerical example</h2>
        <button type="button" class="reset" id="reset">Reset example</button>
      </div>
      <div class="demo-body">
        <div class="input-pane">
          <h3>Observed data &amp; null</h3>
          <div class="controls">${test.fields.map((field) => renderField(field, state.inputs[field.key])).join("")}</div>
          ${tailSelector(Boolean(test.tails), state.tail)}
        </div>
        <div class="result-pane" id="result" aria-live="polite"></div>
      </div>
      ${glanceCard(test, state.tail)}
      <div class="calc" id="summary" hidden></div>
      <details class="calc" id="calc">
        <summary class="walkthrough-heading">From data to p-value, step by step</summary>
        <p class="walkthrough-intro">${proseMath(test.derivation)}</p>
        <div id="steps"></div>
      </details>
      ${isCoinTest(test.id) ? '<div class="calc" id="coin-compare"></div>' : ""}
    </section>
    <section class="section">
      <h2>Notes</h2>
      <p>${proseMath(test.note)}</p>
    </section>
    ${nearbyTests(test)}
  `;
}
function summaryBlock(item: SummaryBlock, className = "equation"): string {
  return `<p>${proseMath(item.text)}</p>${
    item.formula ? `<div class="${className}">${displayMath(item.formula)}</div>` : ""
  }${
    item.value
      ? `<div class="with-data"><span class="worked-label">With these data</span>${displayMath(item.value)}</div>`
      : ""
  }${
    item.detail
      ? `<details><summary>${esc(item.detail.title)}</summary>${item.detail.blocks.map((part) => summaryBlock(part)).join("")}</details>`
      : ""
  }`;
}
function summaryView(summary: TestSummary, pValue: number): string {
  return `
    <p class="reading"><strong>${proseMath(`$${texPValue(pValue)}$`)}.</strong> ${proseMath(summary.reading)}</p>
    <h3>What we assume</h3>
    ${summaryBlock(summary.assumptions)}
    <h3>Null hypothesis</h3>
    ${summaryBlock(summary.nullHypothesis)}
    <h3>What counts as “extreme”</h3>
    ${summaryBlock(summary.extreme, "equation extreme")}
    <h3>What we are calculating</h3>
    <ol>${summary.calculation.map((item) => `<li>${summaryBlock(item)}</li>`).join("")}</ol>
  `;
}
export function resultView(result: TestResult): {
  html: string;
  summary: string;
  steps: string;
} {
  const graphic = plot(result);
  const html = `
    <div class="metrics">
      <div class="metric">
        <span>Observed statistic · ${esc(result.symbol)}</span><strong>${esc(f(result.statistic))}</strong>
      </div>
      <div class="metric p">
        <span>p-value</span><strong>${esc(result.pValue === 0 ? "≈ 0" : f(result.pValue))}</strong>
      </div>
    </div>
    <h3>${esc(result.distribution.name)}</h3>
    ${graphic.svg}
    <div class="legend">
      <span><i></i>Null ${result.distribution.kind === "discrete" ? "mass" : "density"}</span>
      <span><i class="tail"></i>Summed tail(s)</span>
      <span><i class="obs"></i>Observed statistic</span>
    </div>
    <p class="plot-note">${esc(graphic.note)}</p>
    ${result.warning ? `<div class="warning">${esc(result.warning)}</div>` : ""}
  `;
  return {
    html,
    summary: summaryView(result.summary, result.pValue),
    steps: `
      <ol class="walkthrough">
        ${result.steps
          .map(
            (step) => `
          <li class="derivation-step">
            <h4>${proseMath(esc(step.label))}</h4>
            <p class="step-reason">${proseMath(esc(step.explanation))}</p>
            <div class="worked-equation">
              <span class="worked-label">Symbolic expression</span>
              <div class="equation">${displayMath(step.formula)}</div>
            </div>
            <div class="worked-value">
              <span class="worked-label">With these data</span>
              <div class="numeric">${proseMath(esc(step.value))}</div>
            </div>
          </li>
        `,
          )
          .join("")}
      </ol>`,
  };
}
export function coinComparison(test: StatisticalTest, state: TestState): string {
  return `
    <h3>Same two coins, three null calibrations</h3>
    <p class="subtle">Two-sided p-values using the same observations. Open another test to see its derivation; your coin data carry over.</p>
    <div class="coin-compare">
      ${COIN_METHODS.map(({ id, label }) => {
        const other = getTest(id);
        if (!other) throw new Error(`Missing coin test: ${id}`);
        let p: string;
        try {
          p = f(other.calculate(state.inputs, "two").pValue);
        } catch {
          p = "Undefined";
        }
        return `
          <a class="test-card ${id === test.id ? "selected" : ""}" href="#${id}">
            <strong>${esc(other.name)}</strong><small>${esc(label)}</small><span class="compare-p">${esc(p)}</span>
          </a>`;
      }).join("")}
    </div>
  `;
}
