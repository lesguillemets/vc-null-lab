# The Null Laboratory

An interactive reference on where p-values come from. For each of 23 tests it shows what is assumed, what the null hypothesis is, what counts as extreme, and how the probability of such results is calculated, with worked numerical examples and null-distribution plots. The overview sorts the tests by their kind of calculation (the `method` field): a sum, a share of arrangements, an integral, or an approximation.

This version uses strict TypeScript, native ES modules, vanilla DOM APIs, HTML and CSS. There are no runtime dependencies, frameworks, bundlers, network requests or collected data. TypeScript and Biome are the only direct development dependencies; both are pinned with an npm lockfile.

## Run the site

The compiled site is checked in under `docs/`, so there is no build step for viewing or hosting it:

```sh
python3 -m http.server --directory docs 8000
```

Open <http://localhost:8000/>. Because the application uses ES modules, use an HTTP server rather than opening the HTML via a file URL.

## Development

From the repository root (Node.js 22 or newer):

```sh
npm ci --ignore-scripts
npm run check
```

- `npm run build` — compile TypeScript directly into `docs/js/`
- `npm run typecheck` — type-check without writing JavaScript
- `npm run lint` — check formatting and recommended Biome rules
- `npm run format` — apply formatting to source files
- `npm test` — rebuild and run the Node.js test suite
- `npm run check` — run all checks and tests

When deleting or renaming a source module, remove the corresponding stale generated output (or delete `docs/js/` and rebuild). Biome excludes generated JavaScript and the npm-managed lockfile. A CSS-only specificity rule is disabled because it reports unrelated header and navigation selectors in the existing stylesheet.

## Architecture

```text
src/
├── core/
│   ├── types.ts             # calibration results and discriminated reference laws
│   ├── inputs.ts            # typed field schemas and validated calculation boundary
│   ├── distributions.ts     # special functions, densities and survival functions
│   ├── statistics.ts        # means, sample variances, ranks and parsing
│   ├── exact.ts             # exact rank distributions and discrete tail selection
│   ├── calibration.ts       # reusable p-value calculations
│   ├── summary.ts           # helpers for the short account of a p-value
│   └── derivation.ts        # symbolic worked steps and tail interpretations
├── tests/
│   ├── index.ts             # catalogue
│   ├── shared.ts            # common input schemas
│   ├── proportions.ts       # binomial, Fisher, score, LRT, McNemar, χ²
│   ├── means.ts             # z, t, Welch, variance, ANOVA
│   ├── association.ts       # Pearson, Spearman, OLS slope
│   └── ranks.ts             # rank/sign/permutation tests
└── ui/
    ├── app.ts               # DOM entry point and event wiring
    ├── state.ts             # per-test input state and shared coin data
    ├── views.ts             # pure HTML view construction
    ├── plot.ts              # pure SVG rendering
    ├── math.ts              # TeX-subset to MathML conversion
    └── html.ts              # escaping and errors

docs/                        # deployable site
├── index.html
├── style.css
├── .nojekyll
└── js/                      # generated ES modules (commit these)

tests/                       # Node.js test suite
├── calculations.test.mjs
├── views.test.mjs
├── derivation.test.mjs
├── math.test.mjs
└── fixtures/v0.1-results.json
```

Statistical tests are defined with `defineTest`. The field-schema keys and field types determine the types of the inputs received by each test's `compute` function. Input strings are validated at one boundary, and each calculation returns a typed statistic, p-value, null distribution and worked steps. Each step has a probabilistic explanation, a symbolic formula (authored in a small TeX subset and rendered as MathML), and a live numerical evaluation (escaped text). Each result also carries a `summary`, a short account of the assumptions, of the null hypothesis, of what counts as extreme, and of what is being calculated, each stated in general symbols and then evaluated for the live data; it is shown first, with the worked steps collapsed below it. The tail helpers generate the appropriate probability event for the selected alternative and discrete or continuous null law. Plots narrow the reference distribution using its `kind` field.

## Tests and numerical scope

The initial 23 default examples were checked independently against SciPy 1.17.0. The regression fixtures compare 46 datasets and 118 test-and-tail combinations with the initial JavaScript edition. Other automated tests check plotting, reference mass normalisation, inputs, state sharing and escaping.

These demonstrations remain educational calculators with double-precision limitations and explicit asymptotic/exact distinctions. Browser view tests exercise pure HTML/SVG rendering rather than a real browser.

## GitHub Pages

Push this repository to GitHub and in **Settings → Pages** select **Deploy from a branch**, `main`, and `/docs`. The included `docs/.nojekyll` disables Jekyll processing. Relative module and asset URLs and hash-based navigation work at a repository-specific URL.

Commit both the TypeScript source and rebuilt `docs/js/` whenever you change the site. No custom workflow or build service is required.

## Version

0.4.0 — every test page now shows, below the interactive example, a compact card of the test in symbols and a short summary of the assumptions, the null hypothesis, what counts as extreme and what is being calculated; the detailed walkthrough is collapsed below. The overview is rebuilt around what a p-value is and sorts the tests by kind of calculation. Formulas are rendered as MathML. Some p-values are corrected: equal decimal differences now tie in the signed-rank test, constant data are rejected rather than given extreme p-values, and the permutation test no longer depends on the units or origin of the data. The header discloses the use of AI, and an educational disclaimer is added. No change to runtime dependencies.

0.3.0 — expanded **From data to p-value** walkthroughs across all 23 tests. These explain the statistical argument leading to each calculation, display the symbolic expressions and current numerical substitutions, and use tail-specific probability statements. No change to the statistical algorithms or runtime dependencies.

0.2.0 — TypeScript and architecture migration of the 0.1.0 snapshot.
