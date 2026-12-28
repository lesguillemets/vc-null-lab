import { chiSquareReference, exactReference, normalReference } from "../core/calibration.js";
import { continuousTailStep, discreteTailStep, step } from "../core/derivation.js";
import { binomialMass, hypergeometricMass, logChoose } from "../core/distributions.js";
import type { InputValues } from "../core/inputs.js";
import { defineTest, numberField, textField } from "../core/inputs.js";
import { check, formatNumber as f, parseNumberList, sum } from "../core/statistics.js";
import { block, share, tailConditions, texNumber, texShort } from "../core/summary.js";

const coinFields = [
  numberField("n1", "Coin A · tosses n₁", 30, 1, 500),
  numberField("x1", "Coin A · heads x₁", 20, 0, 500),
  numberField("n2", "Coin B · tosses n₂", 30, 1, 500),
  numberField("x2", "Coin B · heads x₂", 10, 0, 500),
] as const;
function coins(v: InputValues<typeof coinFields>) {
  const { x1, x2, n1, n2 } = v;
  check(x1 <= n1 && x2 <= n2, "Heads cannot exceed tosses.");
  return { p1: x1 / n1, p2: x2 / n2, p: (x1 + x2) / (n1 + n2), ...v };
}
export const proportionsTests = [
  defineTest({
    id: "binomial",
    group: "Proportions & counts",
    name: "Exact binomial test",
    short: "One coin",
    badge: "Exact",
    ref: "Binomial",
    fields: [
      numberField("n", "Tosses n", 20, 1, 500),
      numberField("x", "Heads x", 15, 0, 500),
      numberField("p0", "Null probability p₀", 0.5, 0, 1, 0.01),
    ],
    tails: true,
    question: "Is the probability of heads different from a specified value?",
    model:
      "Independent Bernoulli trials Xᵢ ∼ Bernoulli(p), with a common success probability p and fixed sample size n. The sufficient statistic is the number of heads K = Σ Xᵢ.",
    assumptions: [
      "Observations are independent.",
      "Each trial has the same success probability.",
      "n is fixed by the sampling design (or analysed conditionally).",
    ],
    nullHypothesis: String.raw`$H_0\colon p = p_0$`,
    alternative: String.raw`$H_1\colon p \ne p_0$ (or $p > p_0$ / $p < p_0$).`,
    statisticFormula: String.raw`K = \sum_i X_i \quad \hat{p} = \frac{K}{n}`,
    derivation:
      "Under H₀ the distribution is fully specified. Every possible sequence with k successes has probability p₀ᵏ(1−p₀)ⁿ⁻ᵏ; there are n choose k such sequences.",
    distributionFormula: String.raw`P_0(K = k) = C(n,k)\,p_0^k(1-p_0)^{n-k}`,
    pValueFormula: String.raw`p_{\text{two}} = \sum_{k\colon P_0(K=k) \le P_0(K=x)} P_0(K = k)`,
    note: "The two-sided definition here orders outcomes by their null probability (as in R’s binom.test). The doubled smaller tail is another convention and can yield a different p-value. The one-sided versions sum counts at or beyond x. Exact discrete p-values can be conservative.",
    compute(v, tail) {
      check(v.x <= v.n, "Heads cannot exceed tosses.");
      const pts = Array.from({ length: v.n + 1 }, (_, k) => ({
        x: k,
        p: binomialMass(v.n, k, v.p0),
      }));
      const r = exactReference(
        pts,
        v.x,
        tail,
        v.n * v.p0,
        `Binomial(${v.n}, ${f(v.p0)})`,
        "K",
        "probability",
      );
      return {
        ...r,
        steps: [
          step(
            "Choose a statistic whose sampling law is known",
            "Independent Bernoulli trials have only two outcomes. The likelihood depends on the sample through the number of successes, so the count contains all the information about p. Its proportion is the unrestricted MLE, but it is the count K that we will compare with its distribution under H₀.",
            String.raw`K = \sum_{i=1}^n X_i \quad \hat{p} = \frac{K}{n}`,
            `p̂ = ${v.x}/${v.n} = ${f(v.x / v.n)}`,
          ),
          step(
            "Specify the distribution of hypothetical repetitions under H₀",
            "The null hypothesis fixes p at p₀. If we repeated the experiment n times under that hypothesis, each trial would have success probability p₀. Thus the number of successes is binomial with a fully known parameter; no probability is estimated from the observed count to calibrate the test.",
            String.raw`H_0\colon p = p_0 \quad \Rightarrow K \sim \mathrm{Binomial}(n,p_0) \quad E_0[K] = np_0`,
            `p₀ = ${f(v.p0)}; E₀[K] = ${f(v.n * v.p0)}`,
          ),
          step(
            "Assign a null probability to every possible count",
            "A given sequence containing k successes has probability p₀ᵏ(1−p₀)ⁿ⁻ᵏ. There are C(n,k) such sequences. Adding their probabilities gives the probability mass of the count, including the observed count; we need the entire mass function to ask which outcomes are at least as extreme.",
            String.raw`m_0(k) = C(n,k)\,p_0^k(1-p_0)^{n-k} \quad k = 0,\ldots,n`,
            `P₀(K = ${v.x}) = C(${v.n},${v.x}) × ${f(v.p0)}^${v.x} × ${f(1 - v.p0)}^${v.n - v.x} = ${f(pts[v.x].p)}`,
          ),
          discreteTailStep(r, { variable: "K", point: "k", ordering: "probability" }),
        ],
      };
    },
  }),
  defineTest({
    id: "two-prop",
    group: "Proportions & counts",
    name: "Two-proportion z-test",
    short: "Two coins · score test",
    badge: "Asymptotic",
    ref: "Normal",
    fields: coinFields,
    tails: true,
    question: "Do two independent coins have the same probability of heads?",
    model: "K₁ ∼ Binomial(n₁,p₁) and K₂ ∼ Binomial(n₂,p₂), independently.",
    assumptions: [
      "Independent Bernoulli trials within and between groups.",
      "The pooled expected counts of heads and tails should be sufficiently large for a normal approximation.",
      "Neither group should be degenerate under the fitted null.",
    ],
    nullHypothesis: String.raw`$H_0\colon p_1 = p_2 = p \text{ (unknown)}$`,
    alternative: String.raw`$H_1\colon p_1 \ne p_2$ (or a directional inequality).`,
    statisticFormula: String.raw`\hat{p}_1 = \frac{k_1}{n_1} \quad \hat{p}_2 = \frac{k_2}{n_2} \quad \tilde{p} = \frac{k_1+k_2}{n_1+n_2} \\ z = \frac{\hat{p}_1-\hat{p}_2}{\sqrt{\tilde{p}(1-\tilde{p})\left(\frac{1}{n_1}+\frac{1}{n_2}\right)}}`,
    derivation:
      "Under the null, the likelihood is proportional to p<sup>k₁+k₂</sup>(1−p)<sup>n₁+n₂−k₁−k₂</sup>. Differentiation gives the pooled MLE p̃. Under H₀ the difference of proportions has mean zero and variance p(1−p)(1/n₁+1/n₂). Replacing unknown p with its consistent null estimate and applying the CLT and Slutsky’s theorem yields an asymptotically standard-normal statistic.",
    distributionFormula: String.raw`Z \xrightarrow{d} N(0,1) \text{ under } H_0`,
    pValueFormula: String.raw`p_{\text{two}} \approx 2[1-\Phi(|z|)]`,
    note: "This is the uncorrected score test, not an exact probability computed with p̃ fixed. The plug-in normal approximation differs from conditioning (Fisher’s exact test). Its squared statistic is the Pearson χ² statistic for the associated 2×2 table.",
    compute(v, tail) {
      const { p1, p2, p, n1, n2 } = coins(v);
      check(p > 0 && p < 1, "The pooled MLE is on the boundary; the z statistic is undefined.");
      const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)),
        r = normalReference((p1 - p2) / se, tail);
      return {
        ...r,
        steps: [
          step(
            "Represent the observed difference on the unrestricted model",
            "The two independent binomial likelihoods are maximised separately. The sample proportions are therefore estimates of the two coin biases and their difference is the natural signed contrast. The question is how much such a contrast fluctuates if the two biases are actually equal.",
            String.raw`K_j \sim \mathrm{Binomial}(n_j,p_j) \quad \hat{p}_j = \frac{K_j}{n_j} \quad \hat{\Delta} = \hat{p}_1-\hat{p}_2`,
            `p̂₁ = ${v.x1}/${n1} = ${f(p1)}; p̂₂ = ${v.x2}/${n2} = ${f(p2)}; Δ̂ = ${f(p1 - p2)}`,
          ),
          step(
            "Fit the restricted model under H₀",
            "Equality leaves one unknown common success probability. Under H₀ the likelihood is proportional to p raised to the total number of heads times 1−p raised to the total number of tails. Setting its log-likelihood derivative to zero yields the pooled MLE. This is why pooling belongs in the null variance, rather than averaging the two separate estimated variances.",
            String.raw`H_0\colon p_1=p_2=p \\ \ell_0(p) = (K_1+K_2)\log p + (n_1+n_2-K_1-K_2)\log(1-p) \\ \frac{\partial\ell_0}{\partial p} = 0 \quad \Rightarrow \tilde{p} = \frac{K_1+K_2}{n_1+n_2}`,
            `p̃ = (${v.x1} + ${v.x2})/(${n1} + ${n2}) = ${f(p)}`,
          ),
          step(
            "Work out how the contrast varies under the null",
            "For a binomial count, Var(Kⱼ/nⱼ)=p(1−p)/nⱼ. Independence lets us add the variances of the two proportions. Since p is unknown under H₀, replace it with the consistent restricted estimator p̃. This estimates the standard deviation of the contrast in null repetitions, not the discrepancy itself.",
            String.raw`E_0[\hat{\Delta}] = 0 \quad \mathrm{Var}_0(\hat{\Delta}) = p(1-p)\left(\frac{1}{n_1}+\frac{1}{n_2}\right) \\ \mathrm{SE}_0 = \sqrt{\tilde{p}(1-\tilde{p})\left(\frac{1}{n_1}+\frac{1}{n_2}\right)}`,
            `SE₀ = √[${f(p)}·${f(1 - p)}·(1/${n1}+1/${n2})] = ${f(se)}`,
          ),
          step(
            "Construct a statistic with a parameter-free limiting law",
            "Dividing by the estimated null standard deviation puts the difference on a common scale. With sufficiently large samples and an interior common probability, the binomial CLT and consistency of p̃ (Slutsky’s theorem) imply a standard normal limiting distribution. Importantly, this is not the exact binomial law obtained by treating p̃ as known.",
            String.raw`Z = \frac{\hat{p}_1-\hat{p}_2}{\mathrm{SE}_0} \xrightarrow{d} N(0,1) \text{ under } H_0`,
            `z = (${f(p1)} − ${f(p2)}) / ${f(se)} = ${f(r.statistic)}`,
          ),
          continuousTailStep(r, { variable: "Z", observed: "z", approximate: true }),
        ],
        warning:
          Math.min(n1 * p, n1 * (1 - p), n2 * p, n2 * (1 - p)) < 5
            ? "At least one pooled expected cell count is below 5; the normal approximation may be poor."
            : null,
      };
    },
  }),
  defineTest({
    id: "fisher",
    group: "Proportions & counts",
    name: "Fisher’s exact test",
    short: "Two coins · conditional test",
    badge: "Exact (conditional)",
    ref: "Hypergeom.",
    fields: coinFields,
    tails: true,
    question:
      "Can we compare two coin probabilities without estimating their common probability under the null?",
    model:
      "Two independent binomial counts with fixed group sizes n₁ and n₂. Conditional inference also fixes their total number of heads m.",
    assumptions: [
      "Independent observations within and between groups.",
      "The two group sizes are fixed.",
      "Inference conditions on the observed total number of successes.",
    ],
    nullHypothesis: String.raw`$H_0\colon p_1 = p_2 \text{ (equivalently, odds ratio} = 1)$`,
    alternative: String.raw`$H_1\colon p_1 \ne p_2$ (or a directional inequality).`,
    statisticFormula: String.raw`K_1 \text{ given } K_1+K_2 = m`,
    derivation:
      "Under H₀ the joint probability of (k, m−k) is C(n₁,k)C(n₂,m−k)pᵐ(1−p)ᴺ⁻ᵐ. Dividing by the binomial probability of the total m cancels the unknown p exactly. Every allocation of the fixed m heads across the N tosses is equally likely.",
    distributionFormula: String.raw`P_0(K_1=k \mid M=m) = \frac{C(n_1,k)\,C(n_2,m-k)}{C(n_1+n_2,m)}`,
    pValueFormula: String.raw`p_{\text{two}} = \sum_{k\colon P_0(k \mid m) \le P_0(k_1 \mid m)} P_0(k \mid m)`,
    note: "This implementation uses probability ordering for the two-sided test (not necessarily twice a one-sided tail). Conditioning eliminates the nuisance parameter, rather than substituting its MLE. The price is discreteness and sometimes reduced power.",
    compute(v, tail) {
      const { n1, n2, x1, x2 } = coins(v),
        N = n1 + n2,
        m = x1 + x2,
        lo = Math.max(0, m - n2),
        hi = Math.min(n1, m);
      const pts = Array.from({ length: hi - lo + 1 }, (_, i) => ({
        x: i + lo,
        p: hypergeometricMass(N, m, n1, i + lo),
      }));
      const r = exactReference(
        pts,
        x1,
        tail,
        (n1 * m) / N,
        `Hypergeometric(N=${N}, m=${m}, n₁=${n1})`,
        "K₁",
        "probability",
      );
      const conditions = tailConditions(r.distribution.points),
        ways = (n: number, k: number) => {
          const count = Math.exp(logChoose(n, k));
          return count < 1e9 ? String(Math.round(count)) : texNumber(count);
        },
        choices = ways(N, m),
        [outcome, rule] = {
          two: [
            "split between the coins in a way no more likely than ours",
            "A split is at least as extreme if it is <strong>no more probable than ours</strong>. This ranks splits by their probability, not by how far they are from the expected share. Here that means:",
          ],
          greater: [
            `give coin A ${x1} or more of them`,
            "A split is at least as extreme if coin A gets as many heads as ours or more:",
          ],
          less: [
            `give coin A ${x1} or fewer of them`,
            "A split is at least as extreme if coin A gets as many heads as ours or fewer:",
          ],
        }[tail];
      return {
        ...r,
        summary: {
          reading: `If both coins had the same chance of heads, and ${m} of the ${N} tosses came up heads, those heads would ${outcome} ${share(r.pValue)} of the time.`,
          assumptions: block(
            `All ${N} tosses are independent, and both coins have the same chance of heads: that is $H_0$. We take the total of ${m} heads as given, and ask only how they were split between the coins.`,
          ),
          extreme: block(
            `Coin A got ${x1} of the ${m} heads. Write $k$ for the number it could have got. ${rule}`,
            conditions.length
              ? conditions.join(String.raw` \quad \text{or} \quad `)
              : String.raw`\text{every possible } k`,
          ),
          calculation: [
            block(
              `Line up all ${N} tosses: ${n1} from coin A, then ${n2} from coin B. Choose which ${m} of them are the heads. If the coins are the same, no toss is more likely to be a head than any other, so every choice is equally likely. The number of choices is:`,
              `C(${N},${m}) ${choices.includes("times") ? String.raw`\approx` : "="} ${choices}`,
            ),
            block(
              `Now count the choices that give coin A exactly $k$ heads. Pick $k$ of its ${n1} tosses, and the other $${m}-k$ heads from coin B’s ${n2} tosses:`,
              String.raw`C(${n1},k) \times C(${n2},${m}-k)`,
            ),
            block(
              `Because all choices are equally likely, the probability is the matching choices divided by all choices. For our own split, $k = ${x1}$:`,
              String.raw`P(k) = \frac{C(${n1},k) \times C(${n2},${m}-k)}{C(${N},${m})} \quad P(${x1}) = \frac{${ways(n1, x1)} \times ${ways(n2, x2)}}{${choices}} \approx ${texShort(pts[x1 - lo].p)}`,
            ),
            block(
              "The p-value adds up this probability over every extreme split, the red bars in the plot:",
              String.raw`p = \sum_{${conditions.length ? conditions.join(String.raw` \text{ or } `) : String.raw`\text{all } k`}} P(k) \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Condition on the information containing the nuisance parameter",
            "Under equality, the joint count probability contains a factor pᵐ(1−p)ᴺ⁻ᵐ, where m is the total heads and N the total tosses. The total heads has the same parameter-dependent factor, since M∼Binomial(N,p). Conditioning on M=m cancels that factor exactly, leaving a probability law independent of the unknown common p.",
            String.raw`H_0\colon p_1=p_2=p \quad N=n_1+n_2 \quad M=K_1+K_2 \\ P_0(K_1=k,M=m) = C(n_1,k)\,C(n_2,m-k)\,p^m(1-p)^{N-m}`,
            `N = ${N}, m = ${m}, n₁ = ${n1}`,
          ),
          step(
            "Determine which tables are possible with the fixed margins",
            "A possible number k of heads in group A must be between zero and n₁, and the remaining m−k must be between zero and n₂. Every possible table is thereby represented by one integer k; we need not simulate or estimate any probabilities of success.",
            String.raw`\max(0,m-n_2) \le k \le \min(n_1,m) \quad K_2 = m-k`,
            `k ∈ {${lo}, …, ${hi}}`,
          ),
          step(
            "Derive the conditional null mass function",
            "Divide the joint count probability by P₀(M=m). The common unknown p cancels. Equivalently, choose m success positions out of the N positions uniformly at random; the numerator counts exactly those assignments with k successes in A. This hypergeometric law gives probabilities for every feasible table, not just the observed one.",
            String.raw`m_0(k) = P_0(K_1=k \mid M=m) = \frac{C(n_1,k)\,C(n_2,m-k)}{C(N,m)}`,
            `P₀(K₁ = ${x1} | M = ${m}) = C(${n1},${x1})C(${n2},${m - x1}) / C(${N},${m}) = ${f(pts[x1 - lo].p)}`,
          ),
          discreteTailStep(r, {
            variable: "K_1",
            point: "k",
            ordering: "probability",
            conditioning: "M=m",
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "coin-lrt",
    group: "Proportions & counts",
    name: "Likelihood-ratio test",
    short: "Two coins · likelihood ratio",
    badge: "Asymptotic",
    ref: "χ²",
    fields: coinFields,
    question: "How much worse does the model with a common coin probability fit the data?",
    model:
      "Kⱼ ∼ Binomial(nⱼ,pⱼ), j=1,2, independently. Compare a restricted one-parameter model with the unrestricted two-parameter model.",
    assumptions: [
      "Independent observations and a correctly specified likelihood.",
      "Wilks’ reference distribution assumes large samples and regular, identifiable parameters in the interior of the parameter space.",
      "Nested models; the null has one fewer free parameter.",
    ],
    nullHypothesis: String.raw`$H_0\colon p_1 = p_2$`,
    alternative: String.raw`$H_1\colon p_1$ and $p_2$ unrestricted.`,
    statisticFormula: String.raw`G^2 = -2\log\Lambda = 2[\ell(\hat{p}_1,\hat{p}_2) - \ell(\tilde{p},\tilde{p})]`,
    derivation:
      "Maximise the likelihood separately for both coins (p̂ⱼ=kⱼ/nⱼ), then under equality (p̃=(k₁+k₂)/(n₁+n₂)). The log likelihood (omitting constants that cancel) is ℓ = Σⱼ[kⱼ log pⱼ + (nⱼ−kⱼ) log(1−pⱼ)]. Wilks’ theorem gives a χ² null reference with degrees of freedom equal to the dimension difference, 2−1=1.",
    distributionFormula: String.raw`G^2 \xrightarrow{d} \chi^2_1 \text{ under } H_0`,
    pValueFormula: String.raw`p \approx P(\chi^2_1 \ge G^2_{\text{obs}})`,
    note: "This is the binomial likelihood-ratio test, also called the G-test for a 2×2 table. The χ² reference is asymptotic, not the exact distribution after fixing the null MLE. Boundary cases and sparse counts may violate the approximation.",
    compute(v) {
      const { p1, p2, p, n1, n2, x1, x2 } = coins(v);
      const ll = (n: number, x: number, pr: number) =>
          (x ? x * Math.log(pr) : 0) + (n - x ? (n - x) * Math.log1p(-pr) : 0),
        l1 = ll(n1, x1, p1) + ll(n2, x2, p2),
        l0 = ll(n1, x1, p) + ll(n2, x2, p),
        r = chiSquareReference(Math.max(0, 2 * (l1 - l0)), 1);
      return {
        ...r,
        symbol: "G²",
        steps: [
          step(
            "Find the best possible fit without the equality constraint",
            "Under the unrestricted model each binomial group has its own probability. Maximising the joint likelihood over both probabilities gives the separate sample proportions. This establishes the best likelihood attainable if H₀ is not imposed.",
            String.raw`\ell(p_1,p_2) = \sum_j [K_j\log p_j + (n_j-K_j)\log(1-p_j)] + \text{constant} \\ (\hat{p}_1,\hat{p}_2) = \left(\frac{K_1}{n_1},\frac{K_2}{n_2}\right)`,
            `p̂₁ = ${f(p1)}, p̂₂ = ${f(p2)}`,
          ),
          step(
            "Find the best fit among models satisfying H₀",
            "The restricted parameter space is the line p₁=p₂. We maximise the same likelihood along that line rather than at an arbitrary common probability. Its maximiser is the pooled estimate; any loss of fit relative to the unrestricted model is attributable to the equality constraint.",
            String.raw`\ell_0 = \max_p \ell(p,p) \quad \tilde{p} = \frac{K_1+K_2}{n_1+n_2}`,
            `p̃ = ${f(p)}`,
          ),
          step(
            "Measure the cost of imposing the null",
            "A likelihood describes how well a specified parameter explains the observed data. The restricted likelihood cannot exceed the unrestricted one. Their ratio is dimensionless and equals one when the best unrestricted fit already satisfies H₀. Working with log-likelihoods is numerically convenient and cancels common binomial coefficients.",
            String.raw`\ell_1=\ell(\hat{p}_1,\hat{p}_2) \quad \ell_0=\ell(\tilde{p},\tilde{p}) \quad \Lambda = \frac{L_0}{L_1} = \exp(\ell_0-\ell_1)`,
            `ℓ₁ = ${f(l1)}, ℓ₀ = ${f(l0)}`,
          ),
          step(
            "Convert the likelihood loss to a reference statistic",
            "Even when H₀ is true, allowing an extra parameter improves a finite-sample maximised likelihood by chance. Under regularity conditions, a quadratic approximation of the log-likelihood around the true parameter yields Wilks’ theorem: twice the gain converges to a chi-square law with degrees of freedom equal to the number of removed constraints (here one).",
            String.raw`G^2 = -2\log\Lambda = 2(\ell_1-\ell_0) \xrightarrow{d} \chi^2_{2-1} \text{ under } H_0`,
            `G² = 2(ℓ₁ − ℓ₀) = ${f(r.statistic)}`,
          ),
          continuousTailStep(
            { ...r, symbol: "G²" },
            { variable: "G^2", observed: "g^2", approximate: true },
          ),
        ],
        warning:
          Math.min(n1 * p, n1 * (1 - p), n2 * p, n2 * (1 - p)) < 5
            ? "Sparse or degenerate cells: the Wilks approximation may be unreliable."
            : null,
      };
    },
  }),
  defineTest({
    id: "mcnemar",
    group: "Proportions & counts",
    name: "Exact McNemar test",
    short: "Paired binary outcomes",
    badge: "Exact (conditional)",
    ref: "Binomial",
    fields: [
      numberField("b", "A positive, B negative (b)", 4, 0, 500),
      numberField("c", "A negative, B positive (c)", 14, 0, 500),
      numberField("aa", "Both positive", 20, 0, 500),
      numberField("nn", "Both negative", 22, 0, 500),
    ],
    tails: true,
    question: "Do matched binary outcomes have equal marginal success probabilities?",
    model:
      "Independent paired binary outcomes (Aᵢ,Bᵢ) with cell probabilities π₁₁, π₁₀, π₀₁, π₀₀. Dependence within each pair is allowed.",
    assumptions: [
      "Pairs are independent; observations within a pair need not be.",
      "Outcomes are binary and paired correctly.",
      "For the exact version, condition on the number of discordant pairs.",
    ],
    nullHypothesis: String.raw`$H_0\colon P(A=1) = P(B=1) \Leftrightarrow \pi_{10} = \pi_{01}$`,
    alternative:
      "The marginal probabilities differ (the displayed statistic counts changes from positive to negative).",
    statisticFormula: String.raw`m = b+c \quad K = b`,
    derivation:
      "Under H₀ the two discordant outcomes have equal probabilities. Conditioning on discordance gives P(A=1,B=0 | discordant) = π₁₀/(π₁₀+π₀₁) = 1/2. Conditional on m discordant observations, the count b therefore has a Binomial(m,1/2) distribution. The concordant counts drop out.",
    distributionFormula: String.raw`K \mid m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
    pValueFormula: String.raw`p_{\text{two}} = P_0\left(\left|K-\frac{m}{2}\right| \ge \left|b-\frac{m}{2}\right|\right)`,
    note: "This is the paired-binary counterpart to a sign test. The usual uncorrected asymptotic McNemar statistic (b−c)²/(b+c) has a χ²₁ reference for many discordant pairs. The exact conditional version avoids that approximation.",
    compute(v, tail) {
      const m = v.b + v.c,
        pts = Array.from({ length: m + 1 }, (_, i) => ({ x: i, p: binomialMass(m, i, 0.5) })),
        r = exactReference(pts, v.b, tail, m / 2, `Binomial(${m}, 0.5)`, "b");
      return {
        ...r,
        steps: [
          step(
            "Identify the information about marginal equality",
            "For paired binary outcomes, the difference between the two marginal success rates is π₁₀−π₀₁. Concordant pairs contribute equally to both margins, so they cannot inform the direction of their difference. Only discordant pairs, the b and c cells, are relevant to the conditional test.",
            String.raw`H_0\colon \pi_{10} = \pi_{01} \quad M = b+c \quad K=b`,
            `m = b+c = ${v.b} + ${v.c} = ${m}`,
          ),
          step(
            "Condition away the probability of discordance",
            "Under H₀, the two kinds of discordance have equal probabilities. Provided discordance has positive probability, its direction conditional on discordance is then a fair Bernoulli event. Conditioning on the total number of discordant pairs eliminates the unknown overall discordance rate; independence across pairs yields a binomial reference law.",
            String.raw`P_0(A=1,B=0 \mid \text{discordant}) = \frac{\pi_{10}}{\pi_{10}+\pi_{01}} = \frac{1}{2} \\ K \mid M=m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
            "P₀(A positive, B negative | discordant) = 1/2",
          ),
          step(
            "Calculate the probability mass of every discordance count",
            "Given m discordant pairs there are 2ᵐ equally likely direction patterns. Exactly C(m,k) have k discordances in the selected direction (A positive, B negative). This counts the probability of each possible K under H₀ without needing to model how often pairs agree.",
            String.raw`m_0(k) = C(m,k)\left(\frac{1}{2}\right)^m \quad k=0,\ldots,m`,
            `P₀(K = ${v.b} | M=${m}) = C(${m},${v.b})/2^${m} = ${f(pts[v.b].p)}`,
          ),
          discreteTailStep(r, {
            variable: "K",
            point: "k",
            centre: String.raw`\frac{m}{2}`,
            conditioning: "M=m",
          }),
        ],
        warning:
          m === 0
            ? "There are no discordant pairs, so the data provide no conditional evidence of a marginal difference."
            : null,
      };
    },
  }),
  defineTest({
    id: "pearson-chi",
    group: "Proportions & counts",
    name: "Pearson χ² independence test",
    short: "Contingency table",
    badge: "Asymptotic",
    ref: "χ²",
    fields: [
      textField(
        "table",
        "Observed table (one row per line)",
        "18, 12, 10\n10, 16, 14\n5, 10, 25",
        "Use comma/space-separated non-negative integer counts.",
      ),
    ],
    question: "Are two categorical variables associated in a population?",
    model:
      "A multinomial sample of N independent observations classified by row R and column C. Under independence P(R=i,C=j)=αᵢβⱼ. Fixed-row multinomial sampling instead tests homogeneity; the statistic is the same.",
    assumptions: [
      "Independent sampled units; each contributes one cell count.",
      "Categories are mutually exclusive.",
      "Expected counts are sufficiently large (small expected counts can invalidate the χ² approximation).",
    ],
    nullHypothesis: String.raw`$H_0\colon \pi_{ij} = \alpha_i\beta_j \text{ for all } i,j$`,
    alternative: "At least one joint cell probability differs from the product of the marginals.",
    statisticFormula: String.raw`E_{ij} = \frac{R_iC_j}{N} \\ X^2 = \sum_{i,j} \frac{(O_{ij}-E_{ij})^2}{E_{ij}}`,
    derivation:
      "The restricted MLEs are α̂ᵢ=Rᵢ/N and β̂ⱼ=Cⱼ/N, so Eᵢⱼ=Nα̂ᵢβ̂ⱼ. Under H₀, centred count fluctuations are asymptotically multivariate normal. The quadratic form after removing fitted marginal directions is χ² with (r−1)(c−1) degrees of freedom: (rc−1)−[(r−1)+(c−1)].",
    distributionFormula: String.raw`X^2 \xrightarrow{d} \chi^2_{(r-1)(c-1)}`,
    pValueFormula: String.raw`p \approx P(\chi^2_{(r-1)(c-1)} \ge X^2_{\text{obs}})`,
    note: "This is a right-tail test because large discrepancies are evidence against independence. The 2×2 uncorrected test is equivalent to the squared two-proportion z-score. For sparse tables, conditional exact or permutation methods may be appropriate.",
    compute(v) {
      const O = v.table
        .trim()
        .split(/\n+/)
        .map((s) => parseNumberList(s, 2, 10));
      const nr = O.length,
        nc = O[0].length;
      check(
        nr >= 2 &&
          nr <= 10 &&
          O.every((a) => a.length === nc && a.every((x) => Number.isInteger(x) && x >= 0)),
        "Use a rectangular 2–10 by 2–10 table of non-negative integer counts.",
      );
      const R = O.map(sum),
        C = O[0].map((_, j) => sum(O.map((a) => a[j]))),
        N = sum(R);
      check(R.every((x) => x > 0) && C.every((x) => x > 0), "Remove empty rows or columns.");
      const E = R.map((a) => C.map((b) => (a * b) / N)),
        q = sum(O.flatMap((a, i) => a.map((x, j) => (x - E[i][j]) ** 2 / E[i][j]))),
        d = (nr - 1) * (nc - 1),
        r = chiSquareReference(q, d);
      return {
        ...r,
        steps: [
          step(
            "Fit the independent categorical model",
            "Under the null, the joint cell probability factors into a row probability and a column probability. Maximising the restricted multinomial likelihood gives the empirical marginal proportions. The observed row and column totals thus determine the fitted null without fitting a separate parameter per cell.",
            String.raw`H_0\colon \pi_{ij} = \alpha_i\beta_j \quad \hat{\alpha}_i = \frac{R_i}{N} \quad \hat{\beta}_j = \frac{C_j}{N}`,
            `Row totals: ${R.join(", ")}; column totals: ${C.join(", ")}; N = ${N}`,
          ),
          step(
            "Translate fitted probabilities into expected counts",
            "Repeating the multinomial sampling under the fitted independent model would give an expected cell count of N times its fitted probability. These expected counts are the null pattern against which the observed table is compared.",
            String.raw`E_{ij} = N\hat{\alpha}_i\hat{\beta}_j = \frac{R_iC_j}{N}`,
            E.map((a) => `[${a.map(f).join(", ")}]`).join("; "),
          ),
          step(
            "Measure the discrepancy on the scale of count fluctuations",
            "Large raw residuals are less surprising in high-count cells. Dividing squared residuals by expected counts standardises the discrepancies. The multinomial covariance is not diagonal, but on the appropriate constraint subspace this Pearson quadratic form is the relevant asymptotic squared-normal distance.",
            String.raw`X^2 = \sum_{i,j} \frac{(O_{ij}-E_{ij})^2}{E_{ij}}`,
            `X² = ${f(q)}`,
          ),
          step(
            "Determine the limiting number of independent normal directions",
            "With r×c cells, fixing the total leaves rc−1 free probabilities. Fitting r−1 row and c−1 column parameters removes their directions of variation. Under regularity and adequate expected counts, the remaining standardised normal directions give a chi-square limit with (r−1)(c−1) degrees of freedom.",
            String.raw`\nu = (rc-1)-[(r-1)+(c-1)] = (r-1)(c-1) \\ X^2 \xrightarrow{d} \chi^2_\nu \text{ under } H_0`,
            `df = (${nr}−1)(${nc}−1) = ${d}`,
          ),
          continuousTailStep(r, { variable: "X^2", observed: "x^2", approximate: true }),
        ],
        warning:
          Math.min(...E.flat()) < 5
            ? "At least one expected count is below 5. The asymptotic approximation may be poor."
            : null,
      };
    },
  }),
  defineTest({
    id: "gof",
    group: "Proportions & counts",
    name: "χ² goodness-of-fit test",
    short: "Specified category probabilities",
    badge: "Asymptotic",
    ref: "χ²",
    fields: [
      textField("counts", "Observed counts", "24, 18, 32, 26"),
      textField("probs", "Null probabilities", "0.25, 0.25, 0.25, 0.25"),
    ],
    question: "Do observed category frequencies fit a completely specified probability model?",
    model: "(O₁,…,Oₖ) ∼ Multinomial(N; π₁,…,πₖ), with fixed N.",
    assumptions: [
      "Independent categorical observations.",
      "Probabilities are specified before analysing the data and sum to one.",
      "All null probabilities are positive and expected counts adequately large.",
    ],
    nullHypothesis: String.raw`$H_0\colon \pi_i = \pi_i^0 \text{ for all } i$`,
    alternative: "The probability vector differs from π⁰.",
    statisticFormula: String.raw`E_i = N\pi_i^0 \quad X^2 = \sum_i \frac{(O_i-E_i)^2}{E_i}`,
    derivation:
      "The multinomial CLT gives centred Gaussian count fluctuations. Since ΣOᵢ=N, only k−1 independent directions remain. Scaling by the null variances in the Pearson quadratic form gives an asymptotic χ² distribution on those directions.",
    distributionFormula: String.raw`X^2 \xrightarrow{d} \chi^2_{k-1}`,
    pValueFormula: String.raw`p \approx P(\chi^2_{k-1} \ge X^2_{\text{obs}})`,
    note: "When q independent parameters are efficiently estimated from the same multinomial counts under appropriate regularity conditions, the usual reference degrees of freedom become k−1−q. This demonstration covers fixed probabilities only.",
    compute(v) {
      const O = parseNumberList(v.counts, 2, 20),
        P = parseNumberList(v.probs, 2, 20);
      check(
        O.length === P.length &&
          O.every((x) => x >= 0 && Number.isInteger(x)) &&
          P.every((x) => x > 0) &&
          Math.abs(sum(P) - 1) < 1e-8,
        "Provide equal-length counts and positive probabilities summing to 1.",
      );
      const N = sum(O);
      check(N > 0, "At least one count must be positive.");
      const E = P.map((x) => N * x),
        q = sum(O.map((x, i) => (x - E[i]) ** 2 / E[i])),
        r = chiSquareReference(q, O.length - 1);
      return {
        ...r,
        steps: [
          step(
            "Specify the multinomial distribution under the null",
            "The null fixes all category probabilities, so an independent sample of N observations would have expected counts Nπᵢ⁰. Unlike the independence test, no probabilities are fitted from the observed categories in this demonstration.",
            String.raw`(O_1,\ldots,O_k) \sim \mathrm{Multinomial}(N,\pi_1^0,\ldots,\pi_k^0) \\ E_i = N\pi_i^0`,
            `N = ${N}; E = [${E.map(f).join(", ")}]`,
          ),
          step(
            "Compare observed counts with the null pattern",
            "Sampling produces deviations even when the specified probabilities are correct. The Pearson statistic squares and weights these deviations by expected counts. Under the multinomial CLT, the vector of standardised count deviations is approximately Gaussian.",
            String.raw`X^2 = \sum_{i=1}^k \frac{(O_i-E_i)^2}{E_i}`,
            `X² = ${f(q)}`,
          ),
          step(
            "Derive the chi-square reference dimension",
            "The counts sum to N, so their deviations cannot vary independently: their sum is zero. The normalised Gaussian fluctuation has k−1 independent directions; its squared norm tends to chi-square with k−1 degrees of freedom. No further dimensions are removed because the category probabilities were specified, not fitted.",
            String.raw`\sum_i (O_i-E_i) = 0 \quad \nu = k-1 \quad X^2 \xrightarrow{d} \chi^2_\nu`,
            `df = ${O.length - 1}`,
          ),
          continuousTailStep(r, { variable: "X^2", observed: "x^2", approximate: true }),
        ],
        warning: Math.min(...E) < 5 ? "Some expected counts are below 5." : null,
      };
    },
  }),
];
