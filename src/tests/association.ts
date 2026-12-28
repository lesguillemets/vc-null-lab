import { exactReference, studentReference } from "../core/calibration.js";
import { continuousTailStep, discreteTailStep, step } from "../core/derivation.js";
import { defineTest, numberField, textField } from "../core/inputs.js";
import { check, formatNumber as f, mean, parseNumberList, ranks, sum } from "../core/statistics.js";
export const associationTests = [
  defineTest({
    id: "pearson-r",
    group: "Association & regression",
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
      "Independent paired observations (Xᵢ,Yᵢ) from a bivariate normal population with correlation ρ.",
    assumptions: [
      "Independent pairs.",
      "Bivariate normality provides the exact calibration. Equivalently, for testing a simple regression slope, use independent normal homoscedastic errors conditional on X.",
      "Both variables have nonzero sample variance; perfect correlation is a degenerate limit.",
    ],
    nullHypothesis: "<i>H</i>₀: ρ = 0",
    alternative: "<i>H</i>₁: ρ ≠ 0 (or a directional inequality).",
    statisticFormula: "r = Σ(Xᵢ−X̄)(Yᵢ−Ȳ) / √[Σ(Xᵢ−X̄)² Σ(Yᵢ−Ȳ)²]<br>T = r√[(n−2)/(1−r²)]",
    derivation:
      "Under bivariate normality, Y conditional on X follows a normal linear regression with constant variance and slope β=ρσᵧ/σₓ. Under ρ=0 the slope is zero. The normalised least-squares slope is independent of the χ² residual variance estimate with n−2 degrees of freedom (intercept and slope fitted). The studentised slope simplifies to the displayed formula in r.",
    distributionFormula: "T ∼ t<sub>n−2</sub> under H₀",
    pValueFormula: "p<sub>two</sub> = 2 P(t<sub>n−2</sub> ≥ |t<sub>obs</sub>|)",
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
      const r = studentReference(rho * Math.sqrt((n - 2) / (1 - rho * rho)), n - 2, tail);
      return {
        ...r,
        steps: [
          step(
            "Remove the unknown locations and form cross-products",
            "Under the bivariate normal model, zero correlation is equivalent to a zero slope in the conditional linear regression of Y on X. Centring removes the intercept, and the cross-products measure variances and joint linear fluctuation. They are sufficient for the observed slope and its standard error.",
            "Sₓₓ=Σᵢ(Xᵢ−X̄)²; &nbsp; Sᵧᵧ=Σᵢ(Yᵢ−Ȳ)²; &nbsp; Sₓᵧ=Σᵢ(Xᵢ−X̄)(Yᵢ−Ȳ)",
            `Sxx = ${f(XX)}, Syy = ${f(YY)}, Sxy = ${f(XY)}`,
          ),
          step(
            "Use a scale-free estimate of association",
            "The correlation standardises the covariance by both variable scales. The least-squares slope equals Sₓᵧ/Sₓₓ, and under the bivariate normal model its population value is ρσᵧ/σₓ. Thus testing ρ=0 can use the exact conditional normal regression slope test.",
            "r=Sₓᵧ/√(SₓₓSᵧᵧ); &nbsp; β̂=Sₓᵧ/Sₓₓ; &nbsp; H₀: ρ=0 ⇔ β=0",
            `r = ${f(XY)}/√(${f(XX)} × ${f(YY)}) = ${f(rho)}`,
          ),
          step(
            "Express the slope's t pivot directly in terms of correlation",
            "Conditional on X, the slope estimate is normal under the null, independent of the scaled chi-square residual sum of squares with n−2 degrees of freedom (intercept and slope fitted). Studentising cancels the unknown residual variance. Substituting SSE=Sᵧᵧ(1−r²) simplifies the slope t statistic to the formula in r.",
            "SSE=Sᵧᵧ(1−r²); &nbsp; T=β̂/√[SSE/((n−2)Sₓₓ)] = r√[(n−2)/(1−r²)] ∼ t<sub>n−2</sub>",
            `t = ${f(rho)}√[(${n}−2)/(1−${f(rho)}²)] = ${f(r.statistic)}; df = ${n - 2}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
  defineTest({
    id: "spearman",
    group: "Association & regression",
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
      "Independent pairs (Xᵢ,Yᵢ). The Y ranks are exchangeable across the fixed X ranks under the independence null.",
    assumptions: [
      "Independent, identically distributed pairs.",
      "Under H₀ the two variables are independent, not merely uncorrelated in ranks.",
      "Measurement scales permit ranks; tied values receive midranks.",
    ],
    nullHypothesis: "<i>H</i>₀: X and Y are independent",
    alternative: "The observed rank correlation is extreme relative to independent pairings.",
    statisticFormula: "rₛ = PearsonCorr(rank(X), rank(Y))",
    derivation:
      "Under independence, conditional on the unordered X and Y values, the assignment of Y values to X values is uniformly random. Convert the two vectors to midranks. Recompute Pearson correlation of the ranks for all n! permutations of the Y ranks, counting duplicate rank arrangements with their multiplicity. Summing the tail of this exact conditional reference calibrates the test without a bivariate normal assumption.",
    distributionFormula: "P₀(rₛ=r | ranks) = #{permutations with rₛ=r}/n!",
    pValueFormula: "p<sub>two</sub> = P₀(|rₛ| ≥ |rₛ,obs|)",
    note: "This is a permutation test of independence using Spearman’s statistic, not a general exact test of the weaker null ρₛ=0. The demonstration enumerates up to 8! permutations, including ties. Larger-sample implementations commonly use approximations or random resampling.",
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
      return {
        ...r,
        steps: [
          step(
            "Condition on the two marginal rank samples",
            "If X and Y are independent, the pairing between their observed values contains no systematic association. Condition on the sorted values (equivalently their two rank vectors for this statistic). Transforming to midranks retains ordinal information and fixes marginal rank distributions, including ties.",
            "Rᵢ=rank(Xᵢ); &nbsp; Sᵢ=rank(Yᵢ)",
            `Rₓ = [${a.map(f).join(", ")}]; Rᵧ = [${b.map(f).join(", ")}]`,
          ),
          step(
            "Choose the rank correlation as a measure of association",
            "Pearson correlation of the ranks is large when high ranks in X tend to pair with high ranks in Y, negative for reversed ordering. The statistic measures the pairing, so it can be recomputed for every alternative pairing while the marginal ranks remain fixed.",
            "rₛ = Σᵢ(Rᵢ−R̄)(Sᵢ−S̄) / √[Σᵢ(Rᵢ−R̄)² Σᵢ(Sᵢ−S̄)²]",
            `rₛ = ${f(obs)}`,
          ),
          step(
            "Derive an exact conditional law from exchangeability",
            "Under independence every permutation of Y indices relative to fixed X indices is equally likely. There are n! such permutations; tied values may give the same statistic but each label permutation still counts. Recompute rₛ for each and divide its multiplicity by n! to obtain the null mass function without a variance model.",
            "rₛ(π)=Corr(R,S<sub>π</sub>); &nbsp; m₀(u)=#{π:rₛ(π)=u}/n!",
            `n! = ${count} permutations; ${pts.length} distinct statistics`,
          ),
          discreteTailStep(r, {
            variable: "rₛ",
            point: "u",
            centre: "0",
            conditioning: "marginal ranks",
            assignments: count,
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "regression",
    group: "Association & regression",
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
    model: "Yᵢ = α + βXᵢ + εᵢ, with εᵢ ∼ iid N(0,σ²), conditional on the design X.",
    assumptions: [
      "Correctly specified linear conditional mean with intercept.",
      "Independent, homoscedastic normal errors for exactness.",
      "Nonconstant predictor and positive residual variance.",
    ],
    nullHypothesis: "<i>H</i>₀: β = β₀",
    alternative: "<i>H</i>₁: β ≠ β₀ (or a directional inequality).",
    statisticFormula:
      "β̂ = S<sub>xy</sub>/S<sub>xx</sub>; α̂ = Ȳ−β̂X̄<br>s² = SSE/(n−2); SE(β̂) = s/√S<sub>xx</sub><br>T = (β̂−β₀)/SE(β̂)",
    derivation:
      "OLS estimates minimise the unrestricted sum of squared residuals and are MLEs of the regression coefficients under Gaussian errors. Conditional on X, β̂ is normal with mean β and variance σ²/Sxx. The residual projection is orthogonal to the fitted-value projection, so SSE/σ² ∼ χ²ₙ₋₂ independently of β̂. The variance cancels from their studentised ratio.",
    distributionFormula: "T ∼ t<sub>n−2</sub> under H₀",
    pValueFormula: "p<sub>two</sub> = 2 P(t<sub>n−2</sub> ≥ |t<sub>obs</sub>|)",
    note: "A coefficient test in multiple regression follows the same principle with SE = s√[(XᵀX)⁻¹]ⱼⱼ and n−rank(X) degrees of freedom. Heteroscedasticity-robust tests use different SEs and approximate calibration. This demo fits simple regression.",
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
      check(sse > 1e-24, "Residual variance must be positive.");
      const se = Math.sqrt(sse / (n - 2) / xx),
        r = studentReference((b - v.beta) / se, n - 2, tail);
      return {
        ...r,
        steps: [
          step(
            "Obtain the least-squares slope and its null sampling model",
            "In a Gaussian linear regression with fixed predictor values, the least-squares fit is the maximum-likelihood fit of the intercept and slope. The slope is a linear combination of independent normal errors, so conditional on X its distribution under H₀ is normal with centre β₀ and variance σ²/Sₓₓ.",
            "Sₓₓ=Σᵢ(Xᵢ−X̄)²; &nbsp; Sₓᵧ=Σᵢ(Xᵢ−X̄)(Yᵢ−Ȳ)<br>β̂=Sₓᵧ/Sₓₓ; &nbsp; α̂=Ȳ−β̂X̄; &nbsp; β̂ | X ∼ N(β₀,σ²/Sₓₓ) under H₀",
            `α̂ = ${f(a)}, β̂ = ${f(b)}`,
          ),
          step(
            "Obtain an independent estimate of the nuisance variance",
            "The residuals are the projection of the response onto the subspace orthogonal to the fitted intercept and slope. With independent normal homoscedastic errors, the residual sum of squares divided by σ² is independent of the fitted coefficients and chi-square with n−2 degrees of freedom.",
            "SSE=Σᵢ(Yᵢ−α̂−β̂Xᵢ)²; &nbsp; S²=SSE/(n−2)<br>V=SSE/σ² ∼ χ²<sub>n−2</sub>; &nbsp; V ⟂ β̂",
            `SSE = ${f(sse)}; s² = ${f(sse / (n - 2))}`,
          ),
          step(
            "Estimate how much the fitted slope fluctuates",
            "The conditional standard deviation of the slope is σ/√Sₓₓ. Replacing σ with the residual standard deviation S makes this observable. Greater spread in X increases information about the slope, while greater residual noise makes the slope estimate less precise.",
            "SD(β̂ | X)=σ/√Sₓₓ; &nbsp; SÊ(β̂)=S/√Sₓₓ",
            `SE(β̂) = √[(${f(sse)}/(${n}−2))/${f(xx)}] = ${f(se)}`,
          ),
          step(
            "Cancel the nuisance variance using a t pivot",
            "Under β=β₀, subtract the hypothesised slope and divide by the estimated standard error. The ratio equals a standard normal divided by the square root of an independent chi-square per degree of freedom. This gives the exact t reference in the Gaussian model.",
            "Z=(β̂−β₀)/(σ/√Sₓₓ); &nbsp; T=(β̂−β₀)/SÊ(β̂)=Z/√[V/(n−2)] ∼ t<sub>n−2</sub>",
            `t = (${f(b)}−${f(v.beta)})/${f(se)} = ${f(r.statistic)}; df = ${n - 2}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
];
