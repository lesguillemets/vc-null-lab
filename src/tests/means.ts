import {
  asymmetricTails,
  fReference,
  normalReference,
  studentReference,
} from "../core/calibration.js";
import { asymmetricTailStep, continuousTailStep, step } from "../core/derivation.js";
import {
  chiSquareDensity,
  fSurvival,
  regularisedGammaP,
  regularisedGammaQ,
  studentDensity,
} from "../core/distributions.js";
import { defineTest, numberField, textField } from "../core/inputs.js";
import {
  check,
  decimalDifference,
  formatNumber as f,
  mean,
  parseNumberList,
  sum,
  variance,
} from "../core/statistics.js";
import { block, share, texNumber, texShort } from "../core/summary.js";
import { threeGroupFields, twoSampleFields } from "./shared.js";
export const meansTests = [
  defineTest({
    id: "one-z",
    group: "Means & variances",
    name: "One-sample z-test",
    short: "Known population variance",
    badge: "Exact (normal model)",
    ref: "Normal",
    fields: [
      numberField("n", "Sample size n", 20, 1, 100000),
      numberField("m", "Sample mean x̄", 5.5, -1e5, 1e5, 0.1),
      numberField("mu", "Null mean μ₀", 5, -1e5, 1e5, 0.1),
      numberField("sigma", "Known population SD σ", 1, 0.000001, 1e5, 0.1),
    ],
    tails: true,
    question: "Does a population mean differ from a reference, when its variance is known?",
    model: "Xᵢ ∼ iid N(μ,σ²), with σ known.",
    assumptions: [
      "Independent observations from a normal population for an exact finite-sample result.",
      "Known, positive population variance (not the variance estimated from this sample).",
      "A CLT can justify approximate use beyond normality when n is large.",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu = \mu_0$`,
    alternative: String.raw`$H_1\colon \mu \ne \mu_0$ (or a directional inequality).`,
    statisticFormula: String.raw`Z = \frac{\bar{X}-\mu_0}{\sigma/\sqrt{n}}`,
    derivation:
      "The mean of independent normal observations is itself normal: X̄ ∼ N(μ,σ²/n). Under H₀, subtract μ₀ and divide by its known standard deviation. This eliminates all unknown parameters from the null distribution.",
    distributionFormula: String.raw`Z \sim N(0,1) \text{ exactly under the normal model.}`,
    pValueFormula: String.raw`p_{\text{two}} = 2[1-\Phi(|z|)]`,
    note: "The key contrast with Student’s t is that σ is known. Replacing σ with the random sample standard deviation changes the finite-sample null distribution.",
    compute(v, tail) {
      const se = v.sigma / Math.sqrt(v.n),
        r = normalReference((v.m - v.mu) / se, tail);
      return {
        ...r,
        steps: [
          step(
            "Derive the law of the sample mean assuming H₀",
            "Independent normal observations have a normally distributed mean. Setting the population mean to μ₀ determines the centre of hypothetical repeated sample means. The population standard deviation σ is known, so this sampling law contains no unknown nuisance parameter.",
            String.raw`X_i \sim N(\mu,\sigma^2) \quad H_0\colon \mu=\mu_0 \\ \bar{X} \sim N\left(\mu_0,\frac{\sigma^2}{n}\right) \text{ under } H_0`,
            `μ₀ = ${f(v.mu)}`,
          ),
          step(
            "Determine the natural scale of null fluctuations",
            "A mean averages independent observations. Its variance is σ²/n, not σ². Taking the square root tells us the typical change in the sample mean from one null repetition to another.",
            String.raw`\mathrm{Var}_0(\bar{X}) = \frac{1}{n^2}\sum_i \sigma^2 = \frac{\sigma^2}{n} \\ \mathrm{SD}_0(\bar{X}) = \frac{\sigma}{\sqrt{n}}`,
            `σ/√n = ${f(v.sigma)}/√${v.n} = ${f(se)}`,
          ),
          step(
            "Transform that sampling law into a standard normal",
            "Subtract the null centre and divide by the known null standard deviation. This removes the units and σ from the reference law. Normality is preserved under an affine transform, so the result is exactly standard normal in the stated model.",
            String.raw`Z = \frac{\bar{X}-\mu_0}{\sigma/\sqrt{n}} \sim N(0,1) \text{ under } H_0`,
            `z = (${f(v.m)}−${f(v.mu)})/${f(se)} = ${f(r.statistic)}`,
          ),
          continuousTailStep(r, { variable: "Z", observed: "z" }),
        ],
      };
    },
  }),
  defineTest({
    id: "one-t",
    group: "Means & variances",
    name: "One-sample Student t-test",
    short: "Unknown population variance",
    badge: "Exact (normal model)",
    ref: "t",
    fields: [
      textField("a", "Observations", "4.2, 5.1, 6.3, 5.8, 4.9, 7.0"),
      numberField("mu", "Null mean μ₀", 5, -1e5, 1e5, 0.1),
    ],
    tails: true,
    question: "Does a population mean differ from a specified value when the variance is unknown?",
    model: "Xᵢ ∼ iid N(μ,σ²) with both μ and σ² unknown.",
    assumptions: [
      "Independent observations.",
      "Normally distributed observations for exactness (the test often approximates well with sufficiently large n).",
      "Positive sample variance.",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu = \mu_0,\sigma^2 \text{ arbitrary}$`,
    alternative: String.raw`$H_1\colon \mu \ne \mu_0$ (or a directional inequality).`,
    statisticFormula: String.raw`s^2 = \frac{\sum_i (X_i-\bar{X})^2}{n-1} \\ T = \frac{\bar{X}-\mu_0}{s/\sqrt{n}}`,
    derivation:
      "Normality gives two independent quantities: Z=(X̄−μ₀)/(σ/√n) ∼ N(0,1) and V=(n−1)s²/σ² ∼ χ²ₙ₋₁. Their ratio Z/√(V/(n−1)) is exactly Student’s t. The unknown σ cancels; we need not plug in σ̂ and pretend it is fixed.",
    distributionFormula: String.raw`T = \frac{Z}{\sqrt{V/(n-1)}} \sim t_{n-1} \quad \text{with } Z \perp V`,
    pValueFormula: String.raw`p_{\text{two}} = 2P(t_{n-1} \ge |t_{\text{obs}}|)`,
    note: "The sample-variance denominator uses n−1, not the normal-model MLE denominator n. The t distribution includes uncertainty from estimating the variance.",
    compute(v, tail) {
      const a = parseNumberList(v.a),
        n = a.length,
        m = mean(a),
        s = Math.sqrt(variance(a));
      check(s > 0, "The sample variance must be positive.");
      const se = s / Math.sqrt(n),
        r = studentReference((m - v.mu) / se, n - 1, tail);
      const mu = texNumber(v.mu),
        observed = texShort(r.statistic),
        cut = texShort(tail === "two" ? Math.abs(r.statistic) : r.statistic),
        [closeness, region, regionValue, area, areaValue] = {
          two: [
            "at least as far from 0 as ours",
            String.raw`|T| \ge |t_{\text{obs}}|`,
            String.raw`|T| \ge ${cut}`,
            String.raw`2\int_{|t_{\text{obs}}|}^{\infty} f_{n-1}(u)\,du`,
            String.raw`2\int_{${cut}}^{\infty} f_{${n - 1}}(u)\,du`,
          ],
          greater: [
            "at least as large as ours",
            String.raw`T \ge t_{\text{obs}}`,
            String.raw`T \ge ${cut}`,
            String.raw`\int_{t_{\text{obs}}}^{\infty} f_{n-1}(u)\,du`,
            String.raw`\int_{${cut}}^{\infty} f_{${n - 1}}(u)\,du`,
          ],
          less: [
            "as low as ours or lower",
            String.raw`T \le t_{\text{obs}}`,
            String.raw`T \le ${cut}`,
            String.raw`\int_{-\infty}^{t_{\text{obs}}} f_{n-1}(u)\,du`,
            String.raw`\int_{-\infty}^{${cut}} f_{${n - 1}}(u)\,du`,
          ],
        }[tail];
      return {
        ...r,
        summary: {
          reading: `If the true mean were $${mu}$, ${share(r.pValue)} of samples of this size would give a $t$ ${closeness}.`,
          assumptions: block(
            "The $n$ observations are independent draws from one normal distribution. Its mean is $\\mu_0$: that is $H_0$. Its standard deviation $\\sigma$ can be anything.",
            undefined,
            String.raw`n = ${n} \quad \mu_0 = ${mu}`,
          ),
          extreme: block(
            `$T$ is the distance of the sample mean from $\\mu_0$, in units of its estimated standard error. A sample is at least as extreme if its $T$ is ${closeness}, $t_{\\text{obs}}$.`,
            String.raw`T = \frac{\bar{X}-\mu_0}{S/\sqrt{n}} \quad ${region}`,
            String.raw`t_{\text{obs}} = ${observed} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "The p-value is the probability that a new sample drawn under $H_0$ is extreme. The draws are independent, so the density of a whole sample is the product of the normal densities $f_0$ of its values. We integrate it over all extreme samples.",
              String.raw`p = \int \ldots \int_{${region}} f_0(x_1) \ldots f_0(x_n)\,dx_1 \ldots dx_n`,
            ),
            block(
              "Only $T$ decides whether a sample is extreme, so we can first collect the samples with the same $T$. This leaves the density of $T$ alone: the $t$ distribution with $n-1$ degrees of freedom, the curve in the plot. It is the same whatever $\\sigma$ is. The constant $c_{n-1}$ makes the total area 1.",
              String.raw`f_{n-1}(u) = c_{n-1}\left(1+\frac{u^2}{n-1}\right)^{-n/2}`,
              String.raw`f_{${n - 1}}(u) \approx ${texShort(studentDensity(0, n - 1))}\left(1+\frac{u^2}{${n - 1}}\right)^{-${n / 2}}`,
            ),
            block(
              "The p-value is the area under this curve over the extreme region, shown in red in the plot.",
              `p = ${area}`,
              String.raw`p = ${areaValue} \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Identify the two random quantities in the normal model",
            "The sample mean estimates μ, but the population variance σ² is unknown even under H₀. Normality gives a crucial decomposition: the centred sample mean is independent of the residual sum of squares, whose distribution after scaling by σ² is chi-square. This independence enables us to eliminate σ rather than pretend it is known.",
            String.raw`\bar{X} = \frac{\sum_i X_i}{n} \quad S^2 = \frac{\sum_i (X_i-\bar{X})^2}{n-1} \\ Z = \frac{\bar{X}-\mu_0}{\sigma/\sqrt{n}} \sim N(0,1) \quad V = \frac{(n-1)S^2}{\sigma^2} \sim \chi^2_{n-1} \quad Z \perp V`,
            `n = ${n}, x̄ = ${f(m)}, s = ${f(s)}`,
          ),
          step(
            "Replace the unknown scale by a random scale estimate",
            "σ/√n is the standard deviation of the mean but is not observable. Estimate it with S/√n. Unlike the known-variance z-test, this denominator varies from one sample to another; the null distribution must account for that additional randomness.",
            String.raw`\hat{\mathrm{SE}}(\bar{X}) = \frac{S}{\sqrt{n}} = \frac{\sigma}{\sqrt{n}}\sqrt{\frac{V}{n-1}}`,
            `s/√n = ${f(s)}/√${n} = ${f(se)}`,
          ),
          step(
            "Eliminate the nuisance parameter through a pivot",
            "Divide the standard normal variable Z by the square root of the independent chi-square variable V divided by its degrees of freedom. σ cancels exactly. This ratio is the definition of Student’s t law; the n−1 degrees of freedom come from estimating the sample mean in the residual sum of squares.",
            String.raw`T = \frac{\bar{X}-\mu_0}{S/\sqrt{n}} = \frac{Z}{\sqrt{V/(n-1)}} \sim t_{n-1}`,
            `t = (${f(m)} − ${f(v.mu)}) / ${f(se)} = ${f(r.statistic)}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
  defineTest({
    id: "paired",
    group: "Means & variances",
    name: "Paired t-test",
    short: "Matched or repeated measures",
    badge: "Exact (normal differences)",
    ref: "t",
    fields: [
      textField("a", "Before / condition A", "4, 5, 6, 5, 7, 6"),
      textField("b", "After / condition B", "5, 6, 6, 7, 8, 7"),
      numberField("mu", "Null mean difference (B−A)", 0, -1e5, 1e5, 0.1),
    ],
    tails: true,
    question: "Is the mean within-pair change zero (or a specified value)?",
    model: "Dᵢ = Bᵢ−Aᵢ ∼ iid N(μᴅ,σᴅ²). Correlation within a pair is allowed.",
    assumptions: [
      "Pairs are properly matched; pairs are independent of one another.",
      "Differences, not necessarily either marginal sample, are normal for exactness.",
      "Positive variance of the differences.",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu_D = \delta_0$`,
    alternative: String.raw`$H_1\colon \mu_D \ne \delta_0$ (or a directional inequality).`,
    statisticFormula: String.raw`D_i = B_i-A_i \quad T = \frac{\bar{D}-\delta_0}{s_D/\sqrt{n}}`,
    derivation:
      "Reduce each pair to one observation Dᵢ. This is a one-sample t-test on the differences. Under H₀, the normalised mean and scaled sample variance of D are independent normal and chi-square variables. Their studentised ratio follows tₙ₋₁.",
    distributionFormula: String.raw`T \sim t_{n-1} \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} = 2P(t_{n-1} \ge |t_{\text{obs}}|)`,
    note: "The sample size is the number of pairs. Ignoring pairing uses the wrong standard error; variance of a difference includes the covariance term.",
    compute(v, tail) {
      const a = parseNumberList(v.a),
        b = parseNumberList(v.b);
      check(a.length === b.length, "Both lists must contain the same number of observations.");
      const d = b.map((x, i) => decimalDifference(x, a[i])),
        m = mean(d),
        n = d.length,
        s = Math.sqrt(variance(d));
      check(s > 0, "Differences must have positive variance.");
      const r = studentReference((m - v.mu) / (s / Math.sqrt(n)), n - 1, tail);
      return {
        ...r,
        steps: [
          step(
            "Convert paired observations into independent sampling units",
            "The test concerns the mean change within a pair. Treating both measurements as independent samples would discard their covariance. Forming differences preserves the pairing and gives one independent observation per pair, reducing the question to a one-sample problem.",
            String.raw`D_i = B_i-A_i \quad D_i \sim N(\mu_D,\sigma_D^2) \quad H_0\colon \mu_D=\delta_0`,
            `D = [${d.map(f).join(", ")}]`,
          ),
          step(
            "Determine the numerator and residual scale of the differences",
            "The difference mean is normally distributed around δ₀ under H₀, while its residual sum of squares divided by the unknown variance is chi-square. Normality of the differences, not necessarily of either marginal measurement, makes these quantities independent.",
            String.raw`\bar{D} = \frac{\sum_i D_i}{n} \quad S_D^2 = \frac{\sum_i (D_i-\bar{D})^2}{n-1} \\ Z = \frac{\bar{D}-\delta_0}{\sigma_D/\sqrt{n}} \sim N(0,1) \quad V = \frac{(n-1)S_D^2}{\sigma_D^2} \sim \chi^2_{n-1} \quad Z \perp V`,
            `D̄ = ${f(m)}, sᴅ = ${f(s)}`,
          ),
          step(
            "Studentise the mean change to cancel unknown variance",
            "Using the estimated scale Sᴅ/√n in the denominator and dividing the independent normal by its chi-square scale gives a parameter-free t pivot. The degrees of freedom are based on the number of pairs.",
            String.raw`T = \frac{\bar{D}-\delta_0}{S_D/\sqrt{n}} = \frac{Z}{\sqrt{V/(n-1)}} \sim t_{n-1}`,
            `t = (${f(m)}−${f(v.mu)})/(${f(s)}/√${n}) = ${f(r.statistic)}; df = ${n - 1}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
  defineTest({
    id: "welch",
    group: "Means & variances",
    name: "Welch’s two-sample t-test",
    short: "Independent groups, unequal variances",
    badge: "Approximate",
    ref: "t",
    fields: twoSampleFields,
    tails: true,
    question:
      "Do two independent populations have the same mean, without assuming equal variances?",
    model: "Xᵢ ∼ iid N(μ₁,σ₁²), Yⱼ ∼ iid N(μ₂,σ₂²), independently, with two unknown variances.",
    assumptions: [
      "Independent observations within and between groups.",
      "Normal populations justify the standard Welch approximation; CLT helps for large samples.",
      "Both samples have at least two observations and the combined standard error is positive.",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu_1-\mu_2 = 0, \sigma_1^2 \text{ and } \sigma_2^2 \text{ arbitrary}$`,
    alternative: String.raw`$H_1\colon \mu_1-\mu_2 \ne 0$ (or a directional inequality).`,
    statisticFormula: String.raw`a = \frac{s_1^2}{n_1} \quad b = \frac{s_2^2}{n_2} \\ T = \frac{\bar{X}-\bar{Y}}{\sqrt{a+b}} \\ \nu = \frac{(a+b)^2}{\frac{a^2}{n_1-1}+\frac{b^2}{n_2-1}}`,
    derivation:
      "The mean difference is normal with variance σ₁²/n₁+σ₂²/n₂. The estimated variance is a weighted sum of two independent scaled χ² variables, independent of the mean difference under normality. Unlike the equal-variance case, this sum is not generally scaled χ². The Welch–Satterthwaite approximation matches its first two moments to a scaled χ² distribution, using sample variances for the unknown weights. The resulting reference is an approximate t with estimated, possibly non-integer degrees of freedom.",
    distributionFormula: String.raw`T \approx t_\nu \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} \approx 2P(t_\nu \ge |t_{\text{obs}}|)`,
    note: "The unequal-variance normal two-sample problem (Behrens–Fisher) does not yield the usual exact t pivot. Welch is a highly useful approximation; it is not obtained by merely fitting a common null variance.",
    compute(v, tail) {
      const x = parseNumberList(v.a),
        y = parseNumberList(v.b),
        n = x.length,
        m = y.length,
        a = variance(x) / n,
        b = variance(y) / m,
        se = Math.sqrt(a + b);
      check(se > 0, "The combined standard error must be positive.");
      const df = (a + b) ** 2 / ((a * a) / (n - 1) + (b * b) / (m - 1)),
        r = studentReference((mean(x) - mean(y)) / se, df, tail);
      return {
        ...r,
        steps: [
          step(
            "Find the contrast and its unknown population variance",
            "Under H₀ the independent sample mean difference has mean zero. With normal populations it is normally distributed, but its variance contains two generally different population variances. Each sample variance estimates its own scale.",
            String.raw`H_0\colon \mu_1=\mu_2 \\ \bar{X}-\bar{Y} \sim N\left(0,\frac{\sigma_1^2}{n_1}+\frac{\sigma_2^2}{n_2}\right) \quad S_j^2 = \frac{\sum_i (X_{ji}-\bar{X}_j)^2}{n_j-1}`,
            "x̄ = " +
              f(mean(x)) +
              ", ȳ = " +
              f(mean(y)) +
              "; s₁² = " +
              f(variance(x)) +
              ", s₂² = " +
              f(variance(y)),
          ),
          step(
            "Estimate the variance of the contrast",
            "Independence means the two variance contributions add. Unlike in the pooled t-test, we cannot replace them by a single common variance. Under normality the estimated denominator squared is a sum of independently scaled chi-square variables and is independent of the numerator.",
            String.raw`a = \frac{S_1^2}{n_1} \quad b = \frac{S_2^2}{n_2} \quad \hat{\mathrm{SE}} = \sqrt{a+b} \\ a+b = \frac{\sigma_1^2V_1}{n_1(n_1-1)} + \frac{\sigma_2^2V_2}{n_2(n_2-1)} \quad V_j \sim \chi^2_{n_j-1}`,
            `a = ${f(a)}, b = ${f(b)}; SE = ${f(se)}`,
          ),
          step(
            "Approximate the random denominator by one scaled chi-square",
            "A weighted sum of chi-squares is not generally chi-square. Welch–Satterthwaite matches its mean and variance to a scaled chi-square. For true contributions A=σ₁²/n₁ and B=σ₂²/n₂, its mean is A+B and variance is 2[A²/(n₁−1)+B²/(n₂−1)]. Matching to (A+B)χ²ν/ν gives the formula below after substituting a,b for A,B.",
            String.raw`\nu \approx \frac{(a+b)^2}{\frac{a^2}{n_1-1}+\frac{b^2}{n_2-1}}`,
            `ν = (${f(a)}+${f(b)})² / [${f(a)}²/(${n}−1) + ${f(b)}²/(${m}−1)] = ${f(df)}`,
          ),
          step(
            "Studentise with the moment-matched reference",
            "If the approximating scaled chi-square were exact and its parameters known, the independent normal divided by its scale would follow tν. Here the approximation and the use of estimated variance weights yield Welch's approximate t reference. The degrees of freedom can therefore be non-integer.",
            String.raw`T = \frac{\bar{X}-\bar{Y}}{\sqrt{a+b}} \approx t_\nu \text{ under } H_0`,
            `t = (${f(mean(x))}−${f(mean(y))})/${f(se)} = ${f(r.statistic)}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t", approximate: true }),
        ],
      };
    },
  }),
  defineTest({
    id: "pooled",
    group: "Means & variances",
    name: "Pooled two-sample t-test",
    short: "Independent groups, equal variances",
    badge: "Exact (normal model)",
    ref: "t",
    fields: twoSampleFields,
    tails: true,
    question: "Are two population means equal if their variances are assumed common?",
    model: "Xᵢ ∼ iid N(μ₁,σ²), Yⱼ ∼ iid N(μ₂,σ²), independently.",
    assumptions: [
      "Independent observations and groups.",
      "Normally distributed outcomes for exactness.",
      "Equal population variances (a substantive modelling assumption).",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu_1 = \mu_2, \sigma^2 \text{ unknown and common}$`,
    alternative: String.raw`$H_1\colon \mu_1 \ne \mu_2$ (or a directional inequality).`,
    statisticFormula: String.raw`s_p^2 = \frac{(n_1-1)s_1^2+(n_2-1)s_2^2}{n_1+n_2-2} \\ T = \frac{\bar{X}-\bar{Y}}{s_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}}`,
    derivation:
      "Each sample’s within-group sum of squares divided by σ² is χ² with nⱼ−1 degrees of freedom. Their sum is χ² with n₁+n₂−2 degrees, independent of the mean difference. Under H₀ the latter divided by σ√(1/n₁+1/n₂) is standard normal. Taking the ratio gives a t pivot in which σ cancels.",
    distributionFormula: String.raw`T \sim t_{n_1+n_2-2} \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} = 2P(t_{n_1+n_2-2} \ge |t_{\text{obs}}|)`,
    note: "The variance is pooled around each group’s own mean, even though the null assumes equal means. This residual variance estimate is independent of the mean contrast. Compare Welch’s test if variances may differ.",
    compute(v, tail) {
      const x = parseNumberList(v.a),
        y = parseNumberList(v.b),
        n = x.length,
        m = y.length,
        df = n + m - 2,
        sp = ((n - 1) * variance(x) + (m - 1) * variance(y)) / df,
        se = Math.sqrt(sp * (1 / n + 1 / m));
      check(se > 0, "The pooled variance must be positive.");
      const r = studentReference((mean(x) - mean(y)) / se, df, tail);
      return {
        ...r,
        steps: [
          step(
            "Determine the sampling law of the mean contrast",
            "With independent normal samples and equal population variance σ², the difference of the two means is normal. Under H₀ its mean is zero and its variance is σ² times the sum of reciprocal sample sizes. There is a single nuisance variance, unlike in Welch’s test.",
            String.raw`H_0\colon \mu_1=\mu_2 \quad \bar{X}-\bar{Y} \sim N\left(0,\sigma^2\left(\frac{1}{n_1}+\frac{1}{n_2}\right)\right)`,
            "x̄ = " +
              f(mean(x)) +
              ", ȳ = " +
              f(mean(y)) +
              "; s₁² = " +
              f(variance(x)) +
              ", s₂² = " +
              f(variance(y)),
          ),
          step(
            "Combine independent residual variation to estimate the common scale",
            "Each group’s residual sum of squares divided by σ² follows chi-square with nⱼ−1 degrees of freedom. They are independent of each other and of the mean contrast. Their sum is chi-square with ν=n₁+n₂−2 degrees of freedom; dividing by ν yields the pooled variance estimate.",
            String.raw`\nu = n_1+n_2-2 \quad S_p^2 = \frac{(n_1-1)S_1^2+(n_2-1)S_2^2}{\nu} \\ V = \frac{\nu S_p^2}{\sigma^2} \sim \chi^2_\nu \quad \hat{\mathrm{SE}} = S_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}`,
            `sₚ² = ${f(sp)}; SE = ${f(se)}`,
          ),
          step(
            "Form the exact t pivot",
            "Standardising the numerator by the true scale would give a standard normal Z. Replacing σ by Sₚ multiplies that denominator by √(V/ν). Since the two variables are independent, σ cancels and the ratio has an exact Student t distribution.",
            String.raw`T = \frac{\bar{X}-\bar{Y}}{S_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}} = \frac{Z}{\sqrt{V/\nu}} \sim t_\nu`,
            `t = (${f(mean(x))}−${f(mean(y))})/${f(se)} = ${f(r.statistic)}; df = ${df}`,
          ),
          continuousTailStep(r, { variable: "T", observed: "t" }),
        ],
      };
    },
  }),
  defineTest({
    id: "variance",
    group: "Means & variances",
    name: "One-sample variance test",
    short: "Normal population variance",
    badge: "Exact (normal model)",
    ref: "χ²",
    fields: [
      textField("a", "Observations", "4, 5, 8, 6, 7, 10, 3"),
      numberField("sigma", "Null population SD σ₀", 1.5, 0.000001, 1e5, 0.1),
    ],
    tails: true,
    question: "Is the population variance equal to a prespecified value?",
    model: "Xᵢ ∼ iid N(μ,σ²), with μ unknown.",
    assumptions: [
      "Independent observations.",
      "Normality is essential to the exact χ² calibration; this test is sensitive to non-normality.",
      "Positive specified variance.",
    ],
    nullHypothesis: String.raw`$H_0\colon \sigma^2 = \sigma_0^2$`,
    alternative: String.raw`$H_1\colon \sigma^2 \ne \sigma_0^2$ (or a directional inequality).`,
    statisticFormula: String.raw`Q = \frac{(n-1)s^2}{\sigma_0^2}`,
    derivation:
      "For the normal model, the residual vector after subtracting the sample mean is an orthogonal projection of an n-dimensional isotropic normal vector onto an (n−1)-dimensional subspace. Its squared norm divided by σ² is a sum of n−1 independent squared standard normals. Under H₀, substitute the known σ₀².",
    distributionFormula: String.raw`Q \sim \chi^2_{n-1} \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} = \min(1, 2\min[P(Q \le q), P(Q \ge q)])`,
    note: "Because χ² is asymmetric, a two-sided equal-tail test is not generally equivalent to selecting values equally far from E[Q]. Both tails are selected to have the same probability as the smaller observed tail.",
    compute(v, tail) {
      const a = parseNumberList(v.a),
        n = a.length,
        s2 = variance(a),
        d = n - 1,
        q = (d * s2) / v.sigma ** 2;
      const range: [number, number] = [0, Math.max(8, d + 4 * Math.sqrt(2 * d))];
      const { lower, upper, pValue, cuts } = asymmetricTails(
        q,
        tail,
        (x) => regularisedGammaP(d / 2, x / 2),
        (x) => regularisedGammaQ(d / 2, x / 2),
        range[1],
      );
      return {
        statistic: q,
        symbol: "Q",
        pValue,
        distribution: {
          kind: "continuous",
          name: `Chi-square · ${d} df`,
          pdf: (x) => chiSquareDensity(x, d),
          range,
          tail,
          cuts,
        },
        steps: [
          step(
            "Extract variation independently of the unknown mean",
            "The population mean is unknown even under the variance null. Subtracting the sample mean projects the normal observation vector onto an (n−1)-dimensional residual subspace. Its squared length divided by the true variance is the sum of n−1 independent squared standard normals.",
            String.raw`S^2 = \frac{\sum_i (X_i-\bar{X})^2}{n-1} \\ V = \frac{(n-1)S^2}{\sigma^2} \sim \chi^2_{n-1}`,
            `s² = ${f(s2)}; n = ${n}`,
          ),
          step(
            "Make the chi-square quantity observable under H₀",
            "Under H₀ the denominator in that pivot is the specified variance σ₀², so it is known. The unknown mean has already been removed by centring. The scaled residual sum of squares now follows a fully specified chi-square law in null repetitions.",
            String.raw`H_0\colon \sigma^2=\sigma_0^2 \quad \Rightarrow Q = \frac{(n-1)S^2}{\sigma_0^2} \sim \chi^2_{n-1}`,
            `Q = (${d} × ${f(s2)}) / ${f(v.sigma ** 2)} = ${f(q)}`,
          ),
          step(
            "Locate the observation in its asymmetric reference law",
            "A chi-square distribution is supported on non-negative values and is generally skewed. Small Q suggests less variability than hypothesised, while large Q suggests more. Compute the cumulative probability on each side rather than comparing distances from the mean.",
            String.raw`L = P_0(Q \le q_{\text{obs}}) = \int_0^{q_{\text{obs}}} f_{\chi^2}(u)\,du \\ U = P_0(Q \ge q_{\text{obs}}) = 1-L`,
            `P(Q ≤ q) = ${f(lower)}; P(Q ≥ q) = ${f(upper)}`,
          ),
          asymmetricTailStep(tail, q, pValue, lower, upper, "Q", "q"),
        ],
      };
    },
  }),
  defineTest({
    id: "f-variance",
    group: "Means & variances",
    name: "F-test of two variances",
    short: "Ratio of independent variances",
    badge: "Exact (normal model)",
    ref: "F",
    fields: twoSampleFields,
    tails: true,
    question: "Do two normal populations have equal variances?",
    model: "Xᵢ ∼ iid N(μ₁,σ₁²) and Yⱼ ∼ iid N(μ₂,σ₂²), independently.",
    assumptions: [
      "Independent observations and groups.",
      "Normality in each population; this test is highly sensitive to departures from normality.",
      "Both population variances are positive.",
    ],
    nullHypothesis: String.raw`$H_0\colon \sigma_1^2/\sigma_2^2 = 1$`,
    alternative: String.raw`$H_1\colon \sigma_1^2/\sigma_2^2 \ne 1$ (or a directional inequality).`,
    statisticFormula: String.raw`F = \frac{s_1^2}{s_2^2}`,
    derivation:
      "Under normality (nⱼ−1)sⱼ²/σⱼ² ∼ χ²ₙⱼ₋₁ independently. Under the null σ₁²=σ₂², dividing the two scaled χ² variables after correcting for degrees of freedom yields the F distribution.",
    distributionFormula: String.raw`F \sim F_{n_1-1,n_2-1} \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} = \min(1, 2\min[P(F \le f), P(F \ge f)])`,
    note: "The two-sided definition uses equal tail areas. Do not use the F-test of equal variances as an automatic prerequisite for choosing between pooled and Welch t-tests; such a selection procedure changes the overall testing properties.",
    compute(v, tail) {
      const x = parseNumberList(v.a),
        y = parseNumberList(v.b),
        s1 = variance(x),
        s2 = variance(y),
        a = x.length - 1,
        b = y.length - 1;
      check(s1 > 0 && s2 > 0, "Both sample variances must be positive.");
      const q = s1 / s2;
      const r = fReference(q, a, b);
      const { lower, upper, pValue, cuts } = asymmetricTails(
        q,
        tail,
        (x) => fSurvival(1 / x, b, a),
        (x) => fSurvival(x, a, b),
        5,
      );
      return {
        ...r,
        pValue,
        distribution: { ...r.distribution, tail, cuts },
        steps: [
          step(
            "Describe the random variance estimates",
            "The independent normal samples have independent residual sums of squares. Each divided by its own population variance is chi-square, with nⱼ−1 degrees because its mean has been estimated. We can exploit this exact joint law without estimating a separate null scale.",
            String.raw`V_1 = \frac{(n_1-1)S_1^2}{\sigma_1^2} \sim \chi^2_{n_1-1} \quad V_2 = \frac{(n_2-1)S_2^2}{\sigma_2^2} \sim \chi^2_{n_2-1} \quad V_1 \perp V_2`,
            `s₁² = ${f(s1)}; s₂² = ${f(s2)}`,
          ),
          step(
            "Cancel the common variance through a ratio",
            "Under H₀ the population variances are equal, so the ratio of sample variances equals the ratio of independent chi-square variables divided by their respective degrees of freedom. This is exactly the definition of the F distribution; the unknown common scale cancels.",
            String.raw`H_0\colon \sigma_1^2=\sigma_2^2 \\ F = \frac{S_1^2}{S_2^2} = \frac{V_1/(n_1-1)}{V_2/(n_2-1)} \sim F_{n_1-1,n_2-1}`,
            `F = ${f(s1)}/${f(s2)} = ${f(q)}; df = (${a}, ${b})`,
          ),
          step(
            "Locate the ratio in the F reference distribution",
            "The distribution is positive and asymmetric, with its shape determined by both sample sizes. A ratio can provide evidence by being unusually small or unusually large. Compute both tail probabilities using the actual degrees of freedom, not the distance of the ratio from one.",
            String.raw`L = P_0(F \le f_{\text{obs}}) \quad U = P_0(F \ge f_{\text{obs}}) = 1-L`,
            `P(F ≤ f) = ${f(lower)}; P(F ≥ f) = ${f(upper)}`,
          ),
          asymmetricTailStep(tail, q, pValue, lower, upper, "F", "f"),
        ],
      };
    },
  }),
  defineTest({
    id: "anova",
    group: "Means & variances",
    name: "One-way ANOVA",
    short: "Three or more independent groups",
    badge: "Exact (normal model)",
    ref: "F",
    fields: threeGroupFields,
    question: "Are all group means equal?",
    model: "Yᵢⱼ = μᵢ + εᵢⱼ, with independent errors εᵢⱼ ∼ N(0,σ²); k groups.",
    assumptions: [
      "Independent observations.",
      "Normal within-group errors for an exact F reference.",
      "A common within-group population variance.",
    ],
    nullHypothesis: String.raw`$H_0\colon \mu_1 = \mu_2 = \ldots = \mu_k$`,
    alternative: "At least two population means differ.",
    statisticFormula: String.raw`\mathrm{SS}_B = \sum_i n_i(\bar{Y}_i-\bar{Y})^2 \quad \mathrm{SS}_W = \sum_{i,j} (Y_{ij}-\bar{Y}_i)^2 \\ F = \frac{\mathrm{SS}_B/(k-1)}{\mathrm{SS}_W/(N-k)}`,
    derivation:
      "The restricted least-squares fit uses a single grand mean; the unrestricted fit uses one mean per group. Their residual sums of squares differ by SSᴮ. The orthogonal normal projections (Cochran’s theorem) give independent SSᴮ/σ² ∼ χ²ₖ₋₁ and SSᵂ/σ² ∼ χ²ₙ₋ₖ under H₀. Taking their ratio after dividing by degrees of freedom cancels σ² and gives F.",
    distributionFormula: String.raw`F \sim F_{k-1,N-k} \text{ under } H_0`,
    pValueFormula: String.raw`p = P(F_{k-1,N-k} \ge F_{\text{obs}})`,
    note: "The null is omnibus: significance does not identify which groups differ. For k=2 the statistic is the square of the pooled two-sample t-statistic. This demo uses three groups.",
    compute(v) {
      const g = [parseNumberList(v.a), parseNumberList(v.b), parseNumberList(v.c)],
        N = sum(g.map((a) => a.length)),
        m = mean(g.flat()),
        k = g.length,
        B = sum(g.map((a) => a.length * (mean(a) - m) ** 2)),
        W = sum(g.flatMap((a) => a.map((x) => (x - mean(a)) ** 2))),
        d1 = k - 1,
        d2 = N - k;
      check(W > 0, "The within-group variance must be positive.");
      const r = fReference(B / d1 / (W / d2), d1, d2);
      return {
        ...r,
        steps: [
          step(
            "Compare the restricted and unrestricted mean models",
            "The equality null constrains all group means to one common value. Least squares (equivalently Gaussian maximum likelihood for the means) gives the grand mean under this restriction and each group mean without it. Comparing their residual sums of squares measures the extra fit bought by allowing group differences.",
            String.raw`H_0\colon \mu_1=\ldots=\mu_k \quad \bar{Y} = \frac{\sum_{i,j} Y_{ij}}{N} \quad \bar{Y}_i = \frac{\sum_j Y_{ij}}{n_i}`,
            `Grand mean = ${f(m)}; group means = ${g.map((a) => f(mean(a))).join(", ")}`,
          ),
          step(
            "Decompose the fluctuation into two independent components",
            "The restricted residual sum of squares splits into between-group and within-group variation. In the Gaussian model these correspond to orthogonal projections. Under H₀ their squared lengths, divided by σ², are independent chi-squares: k−1 dimensions for group contrasts and N−k for within-group residuals.",
            String.raw`\mathrm{SS}_B = \sum_i n_i(\bar{Y}_i-\bar{Y})^2 \quad \mathrm{SS}_W = \sum_{i,j} (Y_{ij}-\bar{Y}_i)^2 \\ V_B = \frac{\mathrm{SS}_B}{\sigma^2} \sim \chi^2_{k-1} \quad V_W = \frac{\mathrm{SS}_W}{\sigma^2} \sim \chi^2_{N-k} \quad V_B \perp V_W`,
            `SSᴮ = ${f(B)}; SSᵂ = ${f(W)}`,
          ),
          step(
            "Compare variance estimates with the correct degrees of freedom",
            "Under equality both sums of squares divided by their degrees of freedom estimate the same σ². The between-group component grows when population means differ, whereas the within-group component still estimates residual variability. This motivates dividing one by the other.",
            String.raw`\mathrm{MS}_B = \frac{\mathrm{SS}_B}{k-1} \quad \mathrm{MS}_W = \frac{\mathrm{SS}_W}{N-k} \\ E_0[\mathrm{MS}_B] = E_0[\mathrm{MS}_W] = \sigma^2`,
            `MSᴮ = ${f(B / d1)}; MSᵂ = ${f(W / d2)}`,
          ),
          step(
            "Construct a scale-free F pivot",
            "The ratio cancels σ². Because the two scaled chi-square components are independent under the null, their ratio follows an exact F law with the two indicated degrees of freedom. Large ratios signal more between-group variation than expected under equality.",
            String.raw`F = \frac{\mathrm{MS}_B}{\mathrm{MS}_W} = \frac{V_B/(k-1)}{V_W/(N-k)} \sim F_{k-1,N-k}`,
            `F = ${f(B / d1)}/${f(W / d2)} = ${f(r.statistic)}; df = (${d1}, ${d2})`,
          ),
          continuousTailStep(r, { variable: "F", observed: "f" }),
        ],
      };
    },
  }),
];
