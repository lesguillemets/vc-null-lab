import { exactReference, studentReference } from "../core/calibration.js";
import { continuousTailStep, discreteTailStep, step } from "../core/derivation.js";
import { defineTest, numberField, textField } from "../core/inputs.js";
import { check, formatNumber as f, mean, parseNumberList, ranks, sum } from "../core/statistics.js";
import {
  block,
  share,
  symmetricRegion,
  texBase,
  texInput,
  texNumber,
  texShort,
} from "../core/summary.js";
import { areaStep, countingStep, discreteRegion, studentCurve } from "./summaries.js";
export const associationTests = [
  defineTest({
    id: "pearson-r",
    group: "Association & regression",
    method: "integral",
    name: "Pearson correlation test",
    short: "Linear association",
    badge: "Exact (bivariate normal)",
    ref: "t",
    fields: [
      textField("x", "X observations", "1, 2, 3, 4, 5, 6, 7, 8"),
      textField("y", "Y observations", "2, 1, 3, 5, 3, 6, 4, 8"),
    ],
    tails: true,
    question: "Is the population Pearson correlation zero?",
    model:
      "Independent paired observations $(X_i,Y_i)$ from a bivariate normal population with correlation $\\rho$.",
    assumptions: [
      "Independent pairs.",
      "Bivariate normality provides the exact calibration. Equivalently, for testing a simple regression slope, use independent normal homoscedastic errors conditional on $X$.",
      "Both variables have nonzero sample variance; perfect correlation is a degenerate limit.",
    ],
    nullHypothesis: String.raw`$H_0\colon \rho = 0$`,
    alternative: String.raw`$H_1\colon \rho \ne 0$ (or a directional inequality).`,
    statisticFormula: String.raw`r = \frac{\sum_i (X_i-\bar{X})(Y_i-\bar{Y})}{\sqrt{\sum_i (X_i-\bar{X})^2 \sum_i (Y_i-\bar{Y})^2}} \\ T = r\sqrt{\frac{n-2}{1-r^2}}`,
    derivation:
      "Under bivariate normality, $Y$ conditional on $X$ follows a normal linear regression with constant variance and slope $\\beta = \\rho\\sigma_Y/\\sigma_X$. Under $\\rho=0$ the slope is zero. The normalised least-squares slope is independent of the $\\chi^2$ residual variance estimate with $n-2$ degrees of freedom (intercept and slope fitted). The studentised slope simplifies to the displayed formula in $r$.",
    distributionFormula: String.raw`T \sim t_{n-2} \text{ under } H_0`,
    pValueFormula: {
      two: String.raw`p = 2P(t_{n-2} \ge |t_{\text{obs}}|)`,
      greater: String.raw`p = P(t_{n-2} \ge t_{\text{obs}})`,
      less: String.raw`p = P(t_{n-2} \le t_{\text{obs}})`,
    },
    note: "A zero population Pearson correlation need not imply independence in general. The equivalence holds for bivariate normal distributions. The null here is specifically zero correlation, not absence of every kind of association.",
    compute(v, tail) {
      const x = parseNumberList(v.x, 3),
        y = parseNumberList(v.y, 3);
      check(x.length === y.length, "X and Y must have equal lengths.");
      const n = x.length,
        dx = x.map((a) => a - mean(x)),
        dy = y.map((a) => a - mean(y)),
        XX = sum(dx.map((a) => a * a)),
        YY = sum(dy.map((a) => a * a)),
        XY = sum(dx.map((a, i) => a * dy[i]));
      check(XX > 0 && YY > 0, "Both variables need nonzero variance.");
      const rho = XY / Math.sqrt(XX * YY);
      check(
        Math.abs(rho) < 1 - 1e-14,
        "Perfect correlation gives an undefined finite t-statistic.",
      );
      // Near ±1, retain a few significant digits in the gap to the boundary.
      // Otherwise the displayed t formula can divide by zero.
      const places = 2 - Math.floor(Math.log10(1 - Math.abs(rho)));
      const correlation = places > 6 ? String(Number(rho.toFixed(places))) : texNumber(rho);
      const shortCorrelation = places > 3 ? correlation : texShort(rho);
      const r = studentReference(rho * Math.sqrt((n - 2) / (1 - rho * rho)), n - 2, tail);
      const { closeness, region, regionValue, area, areaValue } = symmetricRegion(
        r.statistic,
        tail,
        "T",
        String.raw`t_{\text{obs}}`,
        String.raw`f_{\nu}`,
        `f_{${n - 2}}`,
      );
      return {
        ...r,
        summary: {
          reading: `If the true correlation were 0, ${share(r.pValue)} of samples of this many pairs would give a $t$ ${closeness}.`,
          assumptions: block(
            "The $n$ pairs $(X_i,Y_i)$ are independent draws from a bivariate normal distribution with correlation $\\rho$. Its means and variances are unknown.",
            undefined,
            `n = ${n}`,
          ),
          nullHypothesis: block(
            "The correlation is 0. For a bivariate normal distribution, this is the same as saying that $X$ and $Y$ are independent.",
            String.raw`H_0\colon \rho = 0`,
          ),
          extreme: block(
            `$T$ is an increasing function of the sample correlation $r$, so a larger $|T|$ is the same as a larger $|r|$. A sample is at least as extreme if its $T$ is ${closeness}, $t_{\\text{obs}}$.`,
            String.raw`T = r\sqrt{\frac{n-2}{1-r^2}} \quad ${region}`,
            String.raw`r \approx ${shortCorrelation} \quad t_{\text{obs}} = ${texShort(r.statistic)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "The p-value is the probability that a new sample drawn under $H_0$ is extreme. Under $H_0$ all the values are independent, so the density of a whole sample is the product of the normal densities $f_X$ and $f_Y$. We integrate it over all extreme samples.",
              String.raw`p = \int \ldots \int_{${region}} \prod_i f_X(x_i)\,f_Y(y_i)\,dx_1 \ldots dy_n`,
            ),
            studentCurve(
              "Only $T$ decides whether a sample is extreme, so we first collect the samples with the same $T$. This leaves the density of $T$ alone: the $t$ distribution with $\\nu = n-2$ degrees of freedom, the curve in the plot. It is the same whatever the means and variances are.",
              n - 2,
            ),
            areaStep(area, areaValue, r.pValue),
          ],
        },
        steps: [
          step(
            "Remove the unknown locations and form cross-products",
            "Under the bivariate normal model, zero correlation is equivalent to a zero slope in the conditional linear regression of $Y$ on $X$. Centring removes the intercept, and the cross-products measure variances and joint linear fluctuation. They are sufficient for the observed slope and its standard error.",
            String.raw`S_{xx} = \sum_i (X_i-\bar{X})^2 \quad S_{yy} = \sum_i (Y_i-\bar{Y})^2 \quad S_{xy} = \sum_i (X_i-\bar{X})(Y_i-\bar{Y})`,
            `$S_{xx} = ${texNumber(XX)}$, $S_{yy} = ${texNumber(YY)}$, $S_{xy} = ${texNumber(XY)}$`,
          ),
          step(
            "Use a scale-free estimate of association",
            "The correlation standardises the covariance by both variable scales. The least-squares slope equals $S_{xy}/S_{xx}$, and under the bivariate normal model its population value is $\\rho\\sigma_Y/\\sigma_X$. Thus testing $\\rho=0$ can use the exact conditional normal regression slope test.",
            String.raw`r = \frac{S_{xy}}{\sqrt{S_{xx}S_{yy}}} \quad \hat{\beta} = \frac{S_{xy}}{S_{xx}} \quad H_0\colon \rho=0 \Leftrightarrow \beta=0`,
            String.raw`$r = \frac{${texNumber(XY)}}{\sqrt{${texNumber(XX)} \times ${texNumber(YY)}}} \approx ${correlation}$`,
          ),
          step(
            "Express the slope's $t$ pivot directly in terms of correlation",
            "Conditional on $X$, the slope estimate is normal under the null, independent of the scaled chi-square residual sum of squares with $n-2$ degrees of freedom (intercept and slope fitted). Studentising cancels the unknown residual variance. Substituting $\\mathrm{SSE} = S_{yy}(1-r^2)$ simplifies the slope $t$ statistic to the formula in $r$.",
            String.raw`\mathrm{SSE} = S_{yy}(1-r^2) \quad T = \frac{\hat{\beta}}{\sqrt{\frac{\mathrm{SSE}}{(n-2)S_{xx}}}} = r\sqrt{\frac{n-2}{1-r^2}} \sim t_{n-2}`,
            String.raw`$t \approx ${correlation}\sqrt{\frac{${n}-2}{1-${texBase(correlation)}^2}} \approx ${texNumber(r.statistic)}$; df = ${n - 2}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
  defineTest({
    id: "spearman",
    group: "Association & regression",
    method: "share",
    name: "Spearman rank correlation test",
    short: "Monotone association · permutation",
    badge: "Exact (permutation)",
    ref: "Permutation",
    fields: [
      textField("x", "X observations", "1, 2, 3, 4, 5, 6, 7", "3–8 observations."),
      textField("y", "Y observations", "2, 1, 4, 3, 6, 5, 7"),
    ],
    tails: true,
    question: "Is a rank correlation unusual under independence of the two variables?",
    model:
      "Independent pairs $(X_i,Y_i)$. The $Y$ ranks are exchangeable across the fixed $X$ ranks under the independence null.",
    assumptions: [
      "Independent, identically distributed pairs.",
      "Under $H_0$ the two variables are independent, not merely uncorrelated in ranks.",
      "Measurement scales permit ranks; tied values receive midranks.",
    ],
    nullHypothesis: String.raw`$H_0\colon X \text{ and } Y \text{ are independent}$`,
    alternative: "The observed rank correlation is extreme relative to independent pairings.",
    statisticFormula: String.raw`r_s = \mathrm{PearsonCorr}(\mathrm{rank}(X), \mathrm{rank}(Y))`,
    derivation:
      "Under independence, conditional on the unordered $X$ and $Y$ values, the assignment of $Y$ values to $X$ values is uniformly random. Convert the two vectors to midranks. Recompute Pearson correlation of the ranks for all $n!$ permutations of the $Y$ ranks, counting duplicate rank arrangements with their multiplicity. Summing the tail of this exact conditional reference calibrates the test without a bivariate normal assumption.",
    distributionFormula: String.raw`P_0(r_s=r \mid \text{ranks}) = \frac{\#\{\text{permutations with } r_s=r\}}{n!}`,
    pValueFormula: {
      two: String.raw`p = P_0(|r_s| \ge |r_{s,\text{obs}}|)`,
      greater: String.raw`p = P_0(r_s \ge r_{s,\text{obs}})`,
      less: String.raw`p = P_0(r_s \le r_{s,\text{obs}})`,
    },
    note: "This is a permutation test of independence using Spearman’s statistic, not a general exact test of the weaker null $\\rho_s=0$. The demonstration enumerates up to $8!$ permutations, including ties. Larger-sample implementations commonly use approximations or random resampling.",
    compute(v, tail) {
      const x = parseNumberList(v.x, 3, 8),
        y = parseNumberList(v.y, 3, 8);
      check(x.length === y.length, "X and Y must have equal lengths.");
      const a = ranks(x),
        b = ranks(y),
        n = a.length,
        am = mean(a),
        bm = mean(b),
        A0 = a.map((z) => z - am),
        B0 = b.map((z) => z - bm),
        den = Math.sqrt(sum(A0.map((z) => z * z)) * sum(B0.map((z) => z * z)));
      check(den > 0, "Both rank vectors must vary.");
      let calc = (arr: number[]) =>
          Number((sum(A0.map((z, i) => z * arr[i])) / den).toPrecision(12)),
        obs = calc(B0),
        M = new Map<number, number>(),
        count = 0;
      function visit(i: number) {
        if (i === n) {
          const z = calc(B0);
          M.set(z, (M.get(z) || 0) + 1);
          count++;
          return;
        }
        for (let j = i; j < n; j++) {
          [B0[i], B0[j]] = [B0[j], B0[i]];
          visit(i + 1);
          [B0[i], B0[j]] = [B0[j], B0[i]];
        }
      }
      visit(0);
      const pts = [...M].map(([x, c]) => ({ x, p: c / count })).sort((a, b) => a.x - b.x),
        r = exactReference(pts, obs, tail, 0, "Conditional rank-pairing null", "rₛ");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
        r.distribution.points,
        tail,
        "r_s",
        String.raw`r_{\text{obs}}`,
      );
      return {
        ...r,
        summary: {
          reading: `If $X$ and $Y$ were independent, all ways to pair up these ranks would be equally likely, and ${share(r.pValue)} of them give an $r_s$ ${closenessValue}.`,
          assumptions: block(
            "The $n$ pairs $(X_i,Y_i)$ are independent draws from one distribution, which can have any shape.",
            undefined,
            `n = ${n}`,
          ),
          nullHypothesis: block(
            "Within a pair, $X$ and $Y$ are independent.",
            String.raw`H_0\colon X \perp Y`,
          ),
          extreme: block(
            `We take the ranks of the $X$ values and of the $Y$ values as given, and ask only how they were paired. $r_s$ is the correlation between the ranks of $X$ and the ranks of $Y$. A pairing is at least as extreme if its $r_s$ is ${closeness}, $r_{\\text{obs}}$.`,
            region,
            String.raw`r_{\text{obs}} = ${texShort(obs)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "Under $H_0$ the $Y$ values carry no information about which $X$ they belong to. So each of the $n!$ orders of the $Y$ ranks against the fixed $X$ ranks is equally likely.",
              String.raw`P_0(\text{one order}) = \frac{1}{n!}`,
              `${n}! = ${count}`,
            ),
            countingStep(
              "The p-value is the share of orders that are extreme. We go through all of them, compute $r_s$ for each, and count.",
              "orders",
              "n!",
              Math.round(r.pValue * count),
              count,
            ),
          ],
        },
        steps: [
          step(
            "Condition on the two marginal rank samples",
            "If $X$ and $Y$ are independent, the pairing between their observed values contains no systematic association. Condition on the sorted values (equivalently their two rank vectors for this statistic). Transforming to midranks retains ordinal information and fixes marginal rank distributions, including ties.",
            String.raw`R_i = \mathrm{rank}(X_i) \quad S_i = \mathrm{rank}(Y_i)`,
            `$R_x$ = [${a.map(f).join(", ")}]; $R_y$ = [${b.map(f).join(", ")}]`,
          ),
          step(
            "Choose the rank correlation as a measure of association",
            "Pearson correlation of the ranks is large when high ranks in $X$ tend to pair with high ranks in $Y$, negative for reversed ordering. The statistic measures the pairing, so it can be recomputed for every alternative pairing while the marginal ranks remain fixed.",
            String.raw`r_s = \frac{\sum_i (R_i-\bar{R})(S_i-\bar{S})}{\sqrt{\sum_i (R_i-\bar{R})^2 \sum_i (S_i-\bar{S})^2}}`,
            `$r_s = ${texNumber(obs)}$`,
          ),
          step(
            "Derive an exact conditional law from exchangeability",
            "Under independence every permutation of $Y$ indices relative to fixed $X$ indices is equally likely. There are $n!$ such permutations; tied values may give the same statistic but each label permutation still counts. Recompute $r_s$ for each and divide its multiplicity by $n!$ to obtain the null mass function without a variance model.",
            String.raw`r_s(\pi) = \mathrm{Corr}(R,S_\pi) \quad m_0(u) = \frac{\#\{\pi\colon r_s(\pi)=u\}}{n!}`,
            `$n! = ${count}$ permutations; ${pts.length} distinct statistics`,
          ),
          discreteTailStep(r, {
            variable: "r_s",
            point: "u",
            centre: "0",
            conditioning: String.raw`\text{marginal ranks}`,
            assignments: count,
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "regression",
    group: "Association & regression",
    method: "integral",
    name: "Linear regression slope t-test",
    short: "OLS coefficient, simple regression",
    badge: "Exact (normal errors)",
    ref: "t",
    fields: [
      textField("x", "Predictor X", "1, 2, 3, 4, 5, 6, 7, 8"),
      textField("y", "Outcome Y", "2, 1, 3, 5, 3, 6, 4, 8"),
      numberField("beta", "Null slope β₀", 0, -1e5, 1e5, 0.1),
    ],
    tails: true,
    question: "Does a regression slope differ from a specified coefficient?",
    model:
      "$Y_i = \\alpha+\\beta X_i+\\epsilon_i$, with $\\epsilon_i \\sim \\text{iid } N(0,\\sigma^2)$, conditional on the design $X$.",
    assumptions: [
      "Correctly specified linear conditional mean with intercept.",
      "Independent, homoscedastic normal errors for exactness.",
      "Nonconstant predictor and positive residual variance.",
    ],
    nullHypothesis: String.raw`$H_0\colon \beta = \beta_0$`,
    alternative: String.raw`$H_1\colon \beta \ne \beta_0$ (or a directional inequality).`,
    statisticFormula: String.raw`\hat{\beta} = \frac{S_{xy}}{S_{xx}} \quad \hat{\alpha} = \bar{Y}-\hat{\beta}\bar{X} \\ s^2 = \frac{\mathrm{SSE}}{n-2} \quad \mathrm{SE}(\hat{\beta}) = \frac{s}{\sqrt{S_{xx}}} \\ T = \frac{\hat{\beta}-\beta_0}{\mathrm{SE}(\hat{\beta})}`,
    derivation:
      "OLS estimates minimise the unrestricted sum of squared residuals and are MLEs of the regression coefficients under Gaussian errors. Conditional on $X$, $\\hat{\\beta}$ is normal with mean $\\beta$ and variance $\\sigma^2/S_{xx}$. The residual projection is orthogonal to the fitted-value projection, so $\\mathrm{SSE}/\\sigma^2 \\sim \\chi^2_{n-2}$ independently of $\\hat{\\beta}$. The variance cancels from their studentised ratio.",
    distributionFormula: String.raw`T \sim t_{n-2} \text{ under } H_0`,
    pValueFormula: {
      two: String.raw`p = 2P(t_{n-2} \ge |t_{\text{obs}}|)`,
      greater: String.raw`p = P(t_{n-2} \ge t_{\text{obs}})`,
      less: String.raw`p = P(t_{n-2} \le t_{\text{obs}})`,
    },
    note: "A coefficient test in multiple regression follows the same principle with $\\mathrm{SE} = s\\sqrt{[(X^T X)^{-1}]_{jj}}$ and $n-\\mathrm{rank}(X)$ degrees of freedom. Heteroscedasticity-robust tests use different SEs and approximate calibration. This demo fits simple regression.",
    compute(v, tail) {
      const x = parseNumberList(v.x, 3),
        y = parseNumberList(v.y, 3);
      check(x.length === y.length, "X and Y must have equal lengths.");
      const n = x.length,
        mx = mean(x),
        my = mean(y),
        xx = sum(x.map((a) => (a - mx) ** 2)),
        xy = sum(x.map((a, i) => (a - mx) * (y[i] - my)));
      check(xx > 0, "The predictor must vary.");
      const b = xy / xx,
        a = my - b * mx,
        sse = sum(y.map((z, i) => (z - a - b * x[i]) ** 2));
      // Relative to the size of Y: a perfect fit leaves only rounding error.
      check(sse > 1e-28 * sum(y.map((z) => z * z)), "Residual variance must be positive.");
      const se = Math.sqrt(sse / (n - 2) / xx),
        r = studentReference((b - v.beta) / se, n - 2, tail);
      const { closeness, region, regionValue, area, areaValue } = symmetricRegion(
        r.statistic,
        tail,
        "T",
        String.raw`t_{\text{obs}}`,
        String.raw`f_{\nu}`,
        `f_{${n - 2}}`,
      );
      const slope = texInput(v.beta);
      return {
        ...r,
        summary: {
          reading: `If the true slope were $${slope}$, ${share(r.pValue)} of samples with these $X$ values would give a $t$ ${closeness}.`,
          assumptions: block(
            "The $X_i$ are taken as given. Each $Y_i$ is a point on a straight line plus an independent normal error with mean 0 and standard deviation $\\sigma$. The intercept $\\alpha$, the slope $\\beta$ and $\\sigma$ are unknown.",
            String.raw`Y_i = \alpha+\beta X_i+\epsilon_i \quad \epsilon_i \sim N(0,\sigma^2)`,
            `n = ${n}`,
          ),
          nullHypothesis: block(
            "The slope is a particular value, $\\beta_0$. Nothing is said about $\\alpha$ and $\\sigma$.",
            String.raw`H_0\colon \beta = \beta_0`,
            String.raw`\beta_0 = ${slope}`,
          ),
          extreme: block(
            `$T$ is the distance of the fitted slope $\\hat{\\beta}$ from $\\beta_0$, in units of its estimated standard error. $S^2$ is the sum of squared residuals divided by $n-2$, and $S_{xx}$ is the sum of squared deviations of the $X_i$ from their mean. A sample is at least as extreme if its $T$ is ${closeness}, $t_{\\text{obs}}$.`,
            String.raw`T = \frac{\hat{\beta}-\beta_0}{S/\sqrt{S_{xx}}} \quad ${region}`,
            String.raw`\hat{\beta} = ${texShort(b)} \quad \frac{s}{\sqrt{S_{xx}}} = ${texShort(se)} \quad t_{\text{obs}} = ${texShort(r.statistic)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "The p-value is the probability that new $Y$ values drawn under $H_0$, at the same $X_i$, are extreme. Their density is the product of the normal densities $f_i$, centred at $\\alpha+\\beta_0X_i$. We integrate it over all extreme samples.",
              String.raw`p = \int \ldots \int_{${region}} f_1(y_1) \ldots f_n(y_n)\,dy_1 \ldots dy_n`,
            ),
            studentCurve(
              "Only $T$ decides whether a sample is extreme, so we first collect the samples with the same $T$. This leaves the density of $T$ alone: the $t$ distribution, the curve in the plot. It has $\\nu = n-2$ degrees of freedom because the residuals are measured from a line with two fitted numbers. It is the same whatever $\\alpha$ and $\\sigma$ are.",
              n - 2,
            ),
            areaStep(area, areaValue, r.pValue),
          ],
        },
        steps: [
          step(
            "Obtain the least-squares slope and its null sampling model",
            "In a Gaussian linear regression with fixed predictor values, the least-squares fit is the maximum-likelihood fit of the intercept and slope. The slope is a linear combination of independent normal errors, so conditional on $X$ its distribution under $H_0$ is normal with centre $\\beta_0$ and variance $\\sigma^2/S_{xx}$.",
            String.raw`S_{xx} = \sum_i (X_i-\bar{X})^2 \quad S_{xy} = \sum_i (X_i-\bar{X})(Y_i-\bar{Y}) \\ \hat{\beta} = \frac{S_{xy}}{S_{xx}} \quad \hat{\alpha} = \bar{Y}-\hat{\beta}\bar{X} \quad \hat{\beta} \mid X \sim N\left(\beta_0,\frac{\sigma^2}{S_{xx}}\right) \text{ under } H_0`,
            String.raw`$\hat{\alpha} = ${texNumber(a)}$, $\hat{\beta} = ${texNumber(b)}$`,
          ),
          step(
            "Obtain an independent estimate of the nuisance variance",
            "The residuals are the projection of the response onto the subspace orthogonal to the fitted intercept and slope. With independent normal homoscedastic errors, the residual sum of squares divided by $\\sigma^2$ is independent of the fitted coefficients and chi-square with $n-2$ degrees of freedom.",
            String.raw`\mathrm{SSE} = \sum_i (Y_i-\hat{\alpha}-\hat{\beta}X_i)^2 \quad S^2 = \frac{\mathrm{SSE}}{n-2} \\ V = \frac{\mathrm{SSE}}{\sigma^2} \sim \chi^2_{n-2} \quad V \perp \hat{\beta}`,
            String.raw`$\mathrm{SSE} = ${texNumber(sse)}$; $s^2 = ${texNumber(sse / (n - 2))}$`,
          ),
          step(
            "Estimate how much the fitted slope fluctuates",
            "The conditional standard deviation of the slope is $\\sigma/\\sqrt{S_{xx}}$. Replacing $\\sigma$ with the residual standard deviation $S$ makes this observable. Greater spread in $X$ increases information about the slope, while greater residual noise makes the slope estimate less precise.",
            String.raw`\mathrm{SD}(\hat{\beta} \mid X) = \frac{\sigma}{\sqrt{S_{xx}}} \quad \hat{\mathrm{SE}}(\hat{\beta}) = \frac{S}{\sqrt{S_{xx}}}`,
            String.raw`$\mathrm{SE}(\hat{\beta}) = \sqrt{\frac{${texNumber(sse)}/(${n}-2)}{${texNumber(xx)}}} = ${texNumber(se)}$`,
          ),
          step(
            "Cancel the nuisance variance using a $t$ pivot",
            "Under $\\beta=\\beta_0$, subtract the hypothesised slope and divide by the estimated standard error. The ratio equals a standard normal divided by the square root of an independent chi-square per degree of freedom. This gives the exact $t$ reference in the Gaussian model.",
            String.raw`Z = \frac{\hat{\beta}-\beta_0}{\sigma/\sqrt{S_{xx}}} \quad T = \frac{\hat{\beta}-\beta_0}{\hat{\mathrm{SE}}(\hat{\beta})} = \frac{Z}{\sqrt{V/(n-2)}} \sim t_{n-2}`,
            String.raw`$t = \frac{${texNumber(b)}-${texBase(slope)}}{${texNumber(se)}} = ${texNumber(r.statistic)}$; df = ${n - 2}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
];
