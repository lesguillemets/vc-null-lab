import { chiSquareReference, exactReference, normalReference } from "../core/calibration.js";
import { continuousTailStep, discreteTailStep, step } from "../core/derivation.js";
import { binomialMass, hypergeometricMass } from "../core/distributions.js";
import type { InputValues } from "../core/inputs.js";
import { defineTest, numberField, textField } from "../core/inputs.js";
import { check, formatNumber as f, parseNumberList, sum } from "../core/statistics.js";
import {
  block,
  extremeCounts,
  share,
  symmetricRegion,
  texBase,
  texChoose,
  texNumber,
  texShort,
} from "../core/summary.js";
import { areaStep, chiSquareCurve, discreteRegion, fairCoinSteps } from "./summaries.js";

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
const twoCoinAssumptions = (n1: number, n2: number) =>
  block(
    "Coin A is tossed $n_1$ times and coin B $n_2$ times. The tosses are independent. Coin A has chance of heads $\\theta_1$ and coin B has $\\theta_2$. Both $n_1$ and $n_2$ must be large, because the calculation is an approximation.",
    undefined,
    String.raw`n_1 = ${n1} \quad n_2 = ${n2}`,
  );
const twoCoinNull = block(
  "Both coins have the same chance of heads. Nothing is said about its value.",
  String.raw`H_0\colon \theta_1 = \theta_2`,
);
/** The exact probability that both large-sample tests approximate. */
const twoCoinSum = (region: string, convention = "") =>
  block(
    `The probability we want is a sum. Take every pair of counts $(k_1,k_2)$ that is extreme, and add up the probabilities of those pairs. Each is a product of two binomial probabilities, where $\\theta$ is the common chance of heads.${convention}`,
    String.raw`P_{\theta}(${region}) = \sum_{(k_1,k_2)\colon ${region}} P_{\theta}(K_1=k_1)\,P_{\theta}(K_2=k_2) \\ P_{\theta}(K_j=k) = \binom{n_j}{k}\,\theta^k(1-\theta)^{n_j-k}`,
  );
export const proportionsTests = [
  defineTest({
    id: "binomial",
    group: "Proportions & counts",
    method: "sum",
    name: "Exact binomial test",
    short: "One coin",
    badge: "Exact",
    ref: "Binomial",
    fields: [
      numberField("n", "Tosses n", 20, 1, 500),
      numberField("x", "Heads x", 15, 0, 500),
      numberField("p0", "Null probability θ₀", 0.5, 0, 1, 0.01),
    ],
    tails: true,
    question: "Is the probability of heads different from a specified value?",
    model:
      "Independent Bernoulli trials $X_i \\sim \\mathrm{Bernoulli}(\\theta)$, with a common success probability $\\theta$ and fixed sample size $n$. The sufficient statistic is the number of heads $K = \\sum_i X_i$.",
    assumptions: [
      "Observations are independent.",
      "Each trial has the same success probability.",
      "$n$ is fixed by the sampling design (or analysed conditionally).",
    ],
    nullHypothesis: String.raw`$H_0\colon \theta = \theta_0$`,
    alternative: String.raw`$H_1\colon \theta \ne \theta_0$ (or $\theta > \theta_0$ / $\theta < \theta_0$).`,
    statisticFormula: String.raw`K = \sum_i X_i \quad \hat{\theta} = \frac{K}{n}`,
    derivation:
      "Under $H_0$ the distribution is fully specified. Every possible sequence with $k$ successes has probability $\\theta_0^k(1-\\theta_0)^{n-k}$; there are $\\binom{n}{k}$ such sequences.",
    distributionFormula: String.raw`P_0(K = k) = \binom{n}{k}\,\theta_0^k(1-\theta_0)^{n-k}`,
    pValueFormula: {
      two: String.raw`p = \sum_{k\colon P_0(K=k) \le P_0(K=x)} P_0(K = k)`,
      greater: String.raw`p = \sum_{k \ge x} P_0(K = k)`,
      less: String.raw`p = \sum_{k \le x} P_0(K = k)`,
    },
    note: "The two-sided definition here orders outcomes by their null probability (as in R’s binom.test). The doubled smaller tail is another convention and can yield a different p-value. The one-sided versions sum counts at or beyond $x$. Exact discrete p-values can be conservative.",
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
      const { n, x } = v,
        p0 = texNumber(v.p0),
        heads = `${texBase(v.p0)}^{${x}}`,
        tailsPower = `${texBase(1 - v.p0)}^{${n - x}}`,
        counts = extremeCounts(r.distribution.points),
        [outcome, rule, region] = {
          two: [
            `a number of heads no more likely than ours, ${x},`,
            "A count is at least as extreme if it is <strong>no more probable</strong> than the observed one. This ranks counts by their probability, not by how far they are from the expected count.",
            String.raw`P_0(k) \le P_0(x)`,
          ],
          greater: [
            `${x} or more heads`,
            "A count is at least as extreme if it is at least as large as the observed one.",
            String.raw`k \ge x`,
          ],
          less: [
            `${x} or fewer heads`,
            "A count is at least as extreme if it is at most as large as the observed one.",
            String.raw`k \le x`,
          ],
        }[tail];
      return {
        ...r,
        summary: {
          reading: `If the chance of heads were $${p0}$, ${n} tosses would give ${outcome} ${share(r.pValue)} of the time.`,
          assumptions: block(
            "The coin is tossed $n$ times. The tosses are independent, and each has the same chance of heads, $\\theta$.",
            undefined,
            `n = ${n}`,
          ),
          nullHypothesis: block(
            "The chance of heads is a particular value, $\\theta_0$.",
            String.raw`H_0\colon \theta = \theta_0`,
            String.raw`\theta_0 = ${p0}`,
          ),
          extreme: block(
            `We observed $x$ heads. Let $P_0(k)$ be the probability under $H_0$ of getting $k$ heads. ${rule}`,
            region,
            String.raw`x = ${x} \quad ${counts}`,
          ),
          calculation: [
            block(
              "$P_0(k)$ is the probability of one particular sequence with $k$ heads, times the number of such sequences.",
              String.raw`P_0(k) = \binom{n}{k}\,\theta_0^k(1-\theta_0)^{n-k}`,
              String.raw`P_0(${x}) = \binom{${n}}{${x}} \times ${heads} \times ${tailsPower} \approx ${texShort(pts[x].p)}`,
              {
                title: "Show the counting",
                blocks: [
                  block(
                    "The tosses are independent, so the probability of one particular sequence is a product: $\\theta_0$ for each of the $k$ heads and $1-\\theta_0$ for each of the $n-k$ tails.",
                    String.raw`\theta_0^k(1-\theta_0)^{n-k}`,
                    String.raw`${heads} \times ${tailsPower} \approx ${texShort(v.p0 ** x * (1 - v.p0) ** (n - x))}`,
                  ),
                  block(
                    "A sequence is fixed by which $k$ of the $n$ tosses are heads, so the number of sequences is",
                    String.raw`\binom{n}{k}`,
                    texChoose(n, x),
                  ),
                  block(
                    "Two different sequences cannot both happen, so their probabilities add. They are all equal, so adding them is multiplying by their number.",
                  ),
                ],
              },
            ),
            block(
              "The p-value is the total probability of the extreme counts, the red bars in the plot.",
              String.raw`p = \sum_{k\colon ${region}} P_0(k)`,
              String.raw`p = \sum_{${counts}} P_0(k) \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Choose a statistic whose sampling law is known",
            "Independent Bernoulli trials have only two outcomes. The likelihood depends on the sample through the number of successes, so the count contains all the information about $\\theta$. Its proportion is the unrestricted MLE, but it is the count $K$ that we will compare with its distribution under $H_0$.",
            String.raw`K = \sum_{i=1}^n X_i \quad \hat{\theta} = \frac{K}{n}`,
            String.raw`$\hat{\theta} = \frac{${v.x}}{${v.n}} = ${texNumber(v.x / v.n)}$`,
          ),
          step(
            "Specify the distribution of hypothetical repetitions under $H_0$",
            "The null hypothesis fixes $\\theta$ at $\\theta_0$. In every hypothetical repetition of the experiment, each of the $n$ tosses would have success probability $\\theta_0$. Thus the number of successes is binomial with a fully known parameter; no probability is estimated from the observed count to calibrate the test.",
            String.raw`H_0\colon \theta = \theta_0 \quad \Rightarrow K \sim \mathrm{Binomial}(n,\theta_0) \quad E_0[K] = n\theta_0`,
            String.raw`$\theta_0 = ${texNumber(v.p0)}$; $E_0[K] = ${texNumber(v.n * v.p0)}$`,
          ),
          step(
            "Assign a null probability to every possible count",
            "A given sequence containing $k$ successes has probability $\\theta_0^k(1-\\theta_0)^{n-k}$. There are $\\binom{n}{k}$ such sequences. Adding their probabilities gives the probability mass of the count, including the observed count; we need the entire mass function to ask which outcomes are at least as extreme.",
            String.raw`m_0(k) = \binom{n}{k}\,\theta_0^k(1-\theta_0)^{n-k} \quad k = 0,\ldots,n`,
            String.raw`$P_0(K=${x}) = \binom{${n}}{${x}} \times ${heads} \times ${tailsPower} \approx ${texNumber(pts[x].p)}$`,
          ),
          discreteTailStep(r, { variable: "K", point: "k", ordering: "probability" }),
        ],
      };
    },
  }),
  defineTest({
    id: "two-prop",
    group: "Proportions & counts",
    method: "approximation",
    name: "Two-proportion z-test",
    short: "Two coins · score test",
    badge: "Asymptotic",
    ref: "Normal",
    fields: coinFields,
    tails: true,
    question: "Do two independent coins have the same probability of heads?",
    model:
      "$K_1 \\sim \\mathrm{Binomial}(n_1,\\theta_1)$ and $K_2 \\sim \\mathrm{Binomial}(n_2,\\theta_2)$, independently.",
    assumptions: [
      "Independent Bernoulli trials within and between groups.",
      "The pooled expected counts of heads and tails should be sufficiently large for a normal approximation.",
      "Neither group should be degenerate under the fitted null.",
    ],
    nullHypothesis: String.raw`$H_0\colon \theta_1 = \theta_2 = \theta \text{ (unknown)}$`,
    alternative: String.raw`$H_1\colon \theta_1 \ne \theta_2$ (or a directional inequality).`,
    statisticFormula: String.raw`\hat{\theta}_1 = \frac{x_1}{n_1} \quad \hat{\theta}_2 = \frac{x_2}{n_2} \quad \tilde{\theta} = \frac{x_1+x_2}{n_1+n_2} \\ z = \frac{\hat{\theta}_1-\hat{\theta}_2}{\sqrt{\tilde{\theta}(1-\tilde{\theta})\left(\frac{1}{n_1}+\frac{1}{n_2}\right)}}`,
    derivation:
      "Under the null, the likelihood is proportional to $\\theta^{x_1+x_2}(1-\\theta)^{n_1+n_2-x_1-x_2}$. Differentiation gives the pooled MLE $\\tilde{\\theta}$. Under $H_0$ the difference of proportions has mean zero and variance $\\theta(1-\\theta)(1/n_1+1/n_2)$. Replacing unknown $\\theta$ with its consistent null estimate and applying the CLT and Slutsky’s theorem yields an asymptotically standard-normal statistic.",
    distributionFormula: String.raw`Z \xrightarrow{d} N(0,1) \text{ under } H_0`,
    pValueFormula: {
      two: String.raw`p \approx 2[1-\Phi(|z|)]`,
      greater: String.raw`p \approx 1-\Phi(z)`,
      less: String.raw`p \approx \Phi(z)`,
    },
    note: "This is the uncorrected score test, not an exact probability computed with $\\tilde{\\theta}$ fixed. The plug-in normal approximation differs from conditioning (Fisher’s exact test). Its squared statistic is the Pearson $\\chi^2$ statistic for the associated $2 \\times 2$ table.",
    compute(v, tail) {
      const { p1, p2, p, n1, n2 } = coins(v);
      check(p > 0 && p < 1, "The pooled MLE is on the boundary; the z statistic is undefined.");
      const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)),
        r = normalReference((p1 - p2) / se, tail);
      const { closeness, region, regionValue, area, areaValue } = symmetricRegion(
        r.statistic,
        tail,
        "Z",
        String.raw`z_{\text{obs}}`,
        String.raw`\varphi`,
      );
      return {
        ...r,
        summary: {
          reading: `If both coins had the same chance of heads, ${share(r.pValue)} of experiments of this size would give a $z$ ${closeness}, according to the normal approximation.`,
          assumptions: twoCoinAssumptions(n1, n2),
          nullHypothesis: twoCoinNull,
          extreme: block(
            `$Z$ is the difference between the two proportions of heads, in units of its standard error. The standard error is estimated from $\\tilde{\\theta}$, the proportion of heads in all tosses together. A result is at least as extreme if its $Z$ is ${closeness}, $z_{\\text{obs}}$.`,
            String.raw`Z = \frac{\hat{\theta}_1-\hat{\theta}_2}{\sqrt{\tilde{\theta}(1-\tilde{\theta})\left(\frac{1}{n_1}+\frac{1}{n_2}\right)}} \quad ${region}`,
            String.raw`\hat{\theta}_1 = ${texShort(p1)} \quad \hat{\theta}_2 = ${texShort(p2)} \quad \tilde{\theta} = ${texShort(p)} \quad z_{\text{obs}} = ${texShort(r.statistic)} \quad ${regionValue}`,
          ),
          calculation: [
            twoCoinSum(
              region,
              " If all tosses give the same side, $Z$ is $0/0$; the two proportions are then equal, so we count it as 0.",
            ),
            block(
              "We do not know $\\theta$, but for large $n_1$ and $n_2$ we do not need it. Each proportion is an average of many independent tosses, so by the central limit theorem it is close to normal, and so is their difference. Under $H_0$ the difference is centred at 0, and dividing by its standard error makes the spread 1. The bars of the sum then follow the standard normal curve, whatever $\\theta$ is.",
              String.raw`\varphi(u) = \frac{1}{\sqrt{2\pi}}\,e^{-u^2/2}`,
            ),
            block(
              "So we replace the sum by the area under this curve over the extreme region, shown in red in the plot.",
              String.raw`p \approx ${area}`,
              String.raw`p \approx ${areaValue} \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Represent the observed difference on the unrestricted model",
            "The two independent binomial likelihoods are maximised separately. The sample proportions are therefore estimates of the two coin biases and their difference is the natural signed contrast. The question is how much such a contrast fluctuates if the two biases are actually equal.",
            String.raw`K_j \sim \mathrm{Binomial}(n_j,\theta_j) \quad \hat{\theta}_j = \frac{K_j}{n_j} \quad \hat{\Delta} = \hat{\theta}_1-\hat{\theta}_2`,
            String.raw`$\hat{\theta}_1 = \frac{${v.x1}}{${n1}} = ${texNumber(p1)}$; $\hat{\theta}_2 = \frac{${v.x2}}{${n2}} = ${texNumber(p2)}$; $\hat{\Delta} = ${texNumber(p1 - p2)}$`,
          ),
          step(
            "Fit the restricted model under $H_0$",
            "Equality leaves one unknown common success probability. Under $H_0$ the likelihood is proportional to $\\theta$ raised to the total number of heads times $1-\\theta$ raised to the total number of tails. Setting its log-likelihood derivative to zero yields the pooled MLE. This is why pooling belongs in the null variance, rather than averaging the two separate estimated variances.",
            String.raw`H_0\colon \theta_1=\theta_2=\theta \\ \ell_0(\theta) = (K_1+K_2)\log \theta + (n_1+n_2-K_1-K_2)\log(1-\theta) \\ \frac{\partial\ell_0}{\partial \theta} = 0 \quad \Rightarrow \tilde{\theta} = \frac{K_1+K_2}{n_1+n_2}`,
            String.raw`$\tilde{\theta} = \frac{${v.x1}+${v.x2}}{${n1}+${n2}} = ${texNumber(p)}$`,
          ),
          step(
            "Work out how the contrast varies under the null",
            "For a binomial count, $\\mathrm{Var}(K_j/n_j) = \\theta(1-\\theta)/n_j$. Independence lets us add the variances of the two proportions. Since $\\theta$ is unknown under $H_0$, replace it with the consistent restricted estimator $\\tilde{\\theta}$. This estimates the standard deviation of the contrast in null repetitions, not the discrepancy itself.",
            String.raw`E_0[\hat{\Delta}] = 0 \quad \mathrm{Var}_0(\hat{\Delta}) = \theta(1-\theta)\left(\frac{1}{n_1}+\frac{1}{n_2}\right) \\ \mathrm{SE}_0 = \sqrt{\tilde{\theta}(1-\tilde{\theta})\left(\frac{1}{n_1}+\frac{1}{n_2}\right)}`,
            String.raw`$\mathrm{SE}_0 = \sqrt{${texNumber(p)} \times ${texNumber(1 - p)} \times \left(\frac{1}{${n1}}+\frac{1}{${n2}}\right)} = ${texNumber(se)}$`,
          ),
          step(
            "Construct a statistic with a parameter-free limiting law",
            "Dividing by the estimated null standard deviation puts the difference on a common scale. With sufficiently large samples and an interior common probability, the binomial CLT and consistency of $\\tilde{\\theta}$ (Slutsky’s theorem) imply a standard normal limiting distribution. Importantly, this is not the exact binomial law obtained by treating $\\tilde{\\theta}$ as known.",
            String.raw`Z = \frac{\hat{\theta}_1-\hat{\theta}_2}{\mathrm{SE}_0} \xrightarrow{d} N(0,1) \text{ under } H_0`,
            String.raw`$z = \frac{${texNumber(p1)}-${texNumber(p2)}}{${texNumber(se)}} = ${texNumber(r.statistic)}$`,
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
    method: "sum",
    name: "Fisher’s exact test",
    short: "Two coins · conditional test",
    badge: "Exact (conditional)",
    ref: "Hypergeom.",
    fields: coinFields,
    tails: true,
    question:
      "Can we compare two coin probabilities without estimating their common probability under the null?",
    model:
      "Two independent binomial counts with fixed group sizes $n_1$ and $n_2$. Conditional inference also fixes their total number of heads $m$.",
    assumptions: [
      "Independent observations within and between groups.",
      "The two group sizes are fixed.",
      "Inference conditions on the observed total number of successes.",
    ],
    nullHypothesis: String.raw`$H_0\colon \theta_1 = \theta_2 \text{ (equivalently, odds ratio} = 1)$`,
    alternative: String.raw`$H_1\colon \theta_1 \ne \theta_2$ (or a directional inequality).`,
    statisticFormula: String.raw`K_1 \text{ given } K_1+K_2 = m`,
    derivation:
      "Under $H_0$ the joint probability of $(k,m-k)$ is $\\binom{n_1}{k}\\binom{n_2}{m-k}\\theta^m(1-\\theta)^{N-m}$. Dividing by the binomial probability of the total $m$ cancels the unknown $\\theta$ exactly. Every allocation of the fixed $m$ heads across the $N$ tosses is equally likely.",
    distributionFormula: String.raw`P_0(K_1=k \mid M=m) = \frac{\binom{n_1}{k}\binom{n_2}{m-k}}{\binom{n_1+n_2}{m}}`,
    pValueFormula: {
      two: String.raw`p = \sum_{k\colon P_0(k \mid m) \le P_0(x_1 \mid m)} P_0(k \mid m)`,
      greater: String.raw`p = \sum_{k \ge x_1} P_0(k \mid m)`,
      less: String.raw`p = \sum_{k \le x_1} P_0(k \mid m)`,
    },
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
      const counts = extremeCounts(r.distribution.points),
        [outcome, rule, region] = {
          two: [
            "split between the coins in a way no more likely than ours",
            "A split is at least as extreme if it is <strong>no more probable</strong> than the observed one. This ranks splits by their probability, not by how far they are from the expected share.",
            String.raw`P_0(k) \le P_0(x_1)`,
          ],
          greater: [
            `give coin A ${x1} or more of them`,
            "A split is at least as extreme if coin A gets at least as many heads as observed.",
            String.raw`k \ge x_1`,
          ],
          less: [
            `give coin A ${x1} or fewer of them`,
            "A split is at least as extreme if coin A gets at most as many heads as observed.",
            String.raw`k \le x_1`,
          ],
        }[tail];
      return {
        ...r,
        summary: {
          reading: `If both coins had the same chance of heads, and ${m} of the ${N} tosses came up heads, those heads would ${outcome} ${share(r.pValue)} of the time.`,
          assumptions: block(
            "Coin A is tossed $n_1$ times and coin B $n_2$ times, $N = n_1+n_2$ in all. The tosses are independent. Coin A has chance of heads $\\theta_1$ and coin B has $\\theta_2$.",
            undefined,
            String.raw`n_1 = ${n1} \quad n_2 = ${n2} \quad N = ${N}`,
          ),
          nullHypothesis: twoCoinNull,
          extreme: block(
            `Let $m$ be the total number of heads. We take $m$ as given, and ask only how the heads were split between the coins. Coin A got $x_1$ of them. Let $P_0(k)$ be the probability under $H_0$ that it gets $k$ of them. ${rule}`,
            region,
            String.raw`m = ${m} \quad x_1 = ${x1} \quad ${counts}`,
          ),
          calculation: [
            block(
              "Under $H_0$, any $m$ of the $N$ tosses are equally likely to be the heads. So $P_0(k)$ is the share of these choices with $k$ heads from coin A and $m-k$ from coin B.",
              String.raw`P_0(k) = \frac{\binom{n_1}{k}\binom{n_2}{m-k}}{\binom{N}{m}}`,
              String.raw`P_0(${x1}) = \frac{\binom{${n1}}{${x1}}\binom{${n2}}{${x2}}}{\binom{${N}}{${m}}} \approx ${texShort(pts[x1 - lo].p)}`,
              {
                title: "Show the counting",
                blocks: [
                  block(
                    "Every arrangement of $m$ heads and $N-m$ tails has the same probability, because both coins have the same chance of heads. So we only need to count arrangements. In all there are",
                    String.raw`\binom{N}{m}`,
                    texChoose(N, m),
                  ),
                  block(
                    "For $k$ heads from coin A, choose which $k$ of its $n_1$ tosses are heads, and which $m-k$ of coin B’s $n_2$ tosses are. The two choices are independent, so multiply:",
                    String.raw`\binom{n_1}{k} \times \binom{n_2}{m-k}`,
                    String.raw`${texChoose(n1, x1)} \quad ${texChoose(n2, x2)}`,
                  ),
                  block("Dividing the second count by the first gives $P_0(k)$."),
                ],
              },
            ),
            block(
              "The p-value is the total probability of the extreme splits, the red bars in the plot.",
              String.raw`p = \sum_{k\colon ${region}} P_0(k)`,
              String.raw`p = \sum_{${counts}} P_0(k) \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Condition on the information containing the nuisance parameter",
            "Under equality, the joint count probability contains a factor $\\theta^m(1-\\theta)^{N-m}$, where $m$ is the total heads and $N$ the total tosses. The total heads has the same parameter-dependent factor, since $M \\sim \\mathrm{Binomial}(N,\\theta)$. Conditioning on $M=m$ cancels that factor exactly, leaving a probability law independent of the unknown common $\\theta$.",
            String.raw`H_0\colon \theta_1=\theta_2=\theta \quad N=n_1+n_2 \quad M=K_1+K_2 \\ P_0(K_1=k,M=m) = \binom{n_1}{k}\binom{n_2}{m-k}\,\theta^m(1-\theta)^{N-m}`,
            `$N = ${N}$, $m = ${m}$, $n_1 = ${n1}$`,
          ),
          step(
            "Determine which tables are possible with the fixed margins",
            "A possible number $k$ of heads in group A must be between zero and $n_1$, and the remaining $m-k$ must be between zero and $n_2$. Every possible table is thereby represented by one integer $k$; we need not simulate or estimate any probabilities of success.",
            String.raw`\max(0,m-n_2) \le k \le \min(n_1,m) \quad K_2 = m-k`,
            String.raw`$k \in \{${lo},\ldots,${hi}\}$`,
          ),
          step(
            "Derive the conditional null mass function",
            "Divide the joint count probability by $P_0(M=m)$. The common unknown $\\theta$ cancels. Equivalently, choose $m$ success positions out of the $N$ positions uniformly at random; the numerator counts exactly those assignments with $k$ successes in A. This hypergeometric law gives probabilities for every feasible table, not just the observed one.",
            String.raw`m_0(k) = P_0(K_1=k \mid M=m) = \frac{\binom{n_1}{k}\binom{n_2}{m-k}}{\binom{N}{m}}`,
            String.raw`$P_0(K_1=${x1} \mid M=${m}) = \frac{\binom{${n1}}{${x1}}\binom{${n2}}{${x2}}}{\binom{${N}}{${m}}} \approx ${texNumber(pts[x1 - lo].p)}$`,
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
    method: "approximation",
    name: "Likelihood-ratio test",
    short: "Two coins · likelihood ratio",
    badge: "Asymptotic",
    ref: "χ²",
    fields: coinFields,
    question: "How much worse does the model with a common coin probability fit the data?",
    model:
      "$K_j \\sim \\mathrm{Binomial}(n_j,\\theta_j)$, $j=1,2$, independently. Compare a restricted one-parameter model with the unrestricted two-parameter model.",
    assumptions: [
      "Independent observations and a correctly specified likelihood.",
      "Wilks’ reference distribution assumes large samples and regular, identifiable parameters in the interior of the parameter space.",
      "Nested models; the null has one fewer free parameter.",
    ],
    nullHypothesis: String.raw`$H_0\colon \theta_1 = \theta_2$`,
    alternative: String.raw`$H_1\colon \theta_1$ and $\theta_2$ unrestricted.`,
    statisticFormula: String.raw`\Lambda = \frac{L(\tilde{\theta},\tilde{\theta})}{L(\hat{\theta}_1,\hat{\theta}_2)} \quad G^2 = -2\log\Lambda = 2[\ell(\hat{\theta}_1,\hat{\theta}_2) - \ell(\tilde{\theta},\tilde{\theta})] \quad \ell = \log L`,
    derivation:
      "Maximise the likelihood separately for both coins ($\\hat{\\theta}_j = x_j/n_j$), then under equality ($\\tilde{\\theta} = \\frac{x_1+x_2}{n_1+n_2}$). The log-likelihood (omitting constants that cancel) is $\\ell = \\log L = \\sum_j [x_j\\log\\theta_j+(n_j-x_j)\\log(1-\\theta_j)]$. Wilks’ theorem gives a $\\chi^2$ null reference with degrees of freedom equal to the dimension difference, $2-1=1$.",
    distributionFormula: String.raw`G^2 \xrightarrow{d} \chi^2_1 \text{ under } H_0`,
    pValueFormula: String.raw`p \approx P(\chi^2_1 \ge G^2_{\text{obs}})`,
    note: "This is the binomial likelihood-ratio test, also called the G-test for a $2 \\times 2$ table. The $\\chi^2$ reference is asymptotic, not the exact distribution after fixing the null MLE. Boundary cases and sparse counts may violate the approximation.",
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
        summary: {
          reading: `If both coins had the same chance of heads, ${share(r.pValue)} of experiments of this size would give a $G^2$ at least as large as ours, according to the $\\chi^2$ approximation.`,
          assumptions: twoCoinAssumptions(n1, n2),
          nullHypothesis: twoCoinNull,
          extreme: block(
            "The likelihood $L(\\theta_1,\\theta_2)$ is the probability of the observed counts $x_1$ and $x_2$ if the chances of heads are $\\theta_1$ and $\\theta_2$. It is largest at the two observed proportions, $\\hat{\\theta}_1$ and $\\hat{\\theta}_2$. If both coins must share one chance, it is largest at $\\tilde{\\theta}$, the proportion of heads in all tosses together. $\\Lambda$ compares these two maxima: it is the factor by which the data become less probable when we insist on one common chance. A small $\\Lambda$ means a large $G^2$, and a result is at least as extreme if its $G^2$ is at least as large as ours. It does not matter which coin gave more heads.",
            String.raw`L(\theta_1,\theta_2) = P_{\theta_1}(K_1=x_1)\,P_{\theta_2}(K_2=x_2) \\ \Lambda = \frac{L(\tilde{\theta},\tilde{\theta})}{L(\hat{\theta}_1,\hat{\theta}_2)} \quad G^2 = -2\log\Lambda \quad G^2 \ge g^2_{\text{obs}}`,
            String.raw`\hat{\theta}_1 = ${texShort(p1)} \quad \hat{\theta}_2 = ${texShort(p2)} \quad \tilde{\theta} = ${texShort(p)} \quad \Lambda \approx ${texShort(Math.exp(l0 - l1))} \quad g^2_{\text{obs}} = ${texShort(r.statistic)}`,
          ),
          calculation: [
            twoCoinSum(String.raw`G^2 \ge g^2_{\text{obs}}`),
            block(
              "For large $n_1$ and $n_2$, $\\log L$ is close to a parabola around its peak. $G^2$ is then close to the square of the $Z$ in the two-proportion test, and $Z$ is close to standard normal. So $G^2$ behaves like the square of a standard normal variable. Its density is called $\\chi^2$ with 1 degree of freedom.",
              String.raw`f_1(u) = \frac{1}{\sqrt{2\pi u}}\,e^{-u/2} \quad u > 0`,
              undefined,
              {
                title: "Show how squaring gives this curve",
                blocks: [
                  block(
                    "Let $\\varphi$ be the standard normal density. $Z^2$ is at most $u$ exactly when $Z$ is between $-\\sqrt{u}$ and $\\sqrt{u}$:",
                    String.raw`P(Z^2 \le u) = 2\int_0^{\sqrt{u}} \varphi(v)\,dv`,
                  ),
                  block(
                    "Differentiate with respect to $u$:",
                    String.raw`f_1(u) = 2\varphi(\sqrt{u}) \times \frac{1}{2\sqrt{u}} = \frac{1}{\sqrt{2\pi u}}\,e^{-u/2}`,
                  ),
                ],
              },
            ),
            block(
              "So we replace the sum by the area under this curve over the extreme region, shown in red in the plot.",
              String.raw`p \approx \int_{g^2_{\text{obs}}}^{\infty} f_1(u)\,du`,
              String.raw`p \approx \int_{${texShort(r.statistic)}}^{\infty} f_1(u)\,du \approx ${texShort(r.pValue)}`,
            ),
          ],
        },
        steps: [
          step(
            "Find the best possible fit without the equality constraint",
            "Under the unrestricted model each binomial group has its own probability. Maximising the joint likelihood over both probabilities gives the separate sample proportions. This establishes the best likelihood attainable if $H_0$ is not imposed.",
            String.raw`\ell(\theta_1,\theta_2) = \log L(\theta_1,\theta_2) = \sum_j [K_j\log \theta_j + (n_j-K_j)\log(1-\theta_j)] + \text{constant} \\ (\hat{\theta}_1,\hat{\theta}_2) = \left(\frac{K_1}{n_1},\frac{K_2}{n_2}\right)`,
            String.raw`$\hat{\theta}_1 = ${texNumber(p1)}$, $\hat{\theta}_2 = ${texNumber(p2)}$`,
          ),
          step(
            "Find the best fit among models satisfying $H_0$",
            "The restricted parameter space is the line $\\theta_1=\\theta_2$. We maximise the same likelihood along that line rather than at an arbitrary common probability. Its maximiser is the pooled estimate; any loss of fit relative to the unrestricted model is attributable to the equality constraint.",
            String.raw`\ell_0 = \max_\theta \ell(\theta,\theta) \quad \tilde{\theta} = \frac{K_1+K_2}{n_1+n_2}`,
            String.raw`$\tilde{\theta} = ${texNumber(p)}$`,
          ),
          step(
            "Measure the cost of imposing the null",
            "A likelihood describes how well a specified parameter explains the observed data. The restricted likelihood cannot exceed the unrestricted one. Their ratio is dimensionless and equals one when the best unrestricted fit already satisfies $H_0$. Working with log-likelihoods is numerically convenient and cancels common binomial coefficients.",
            String.raw`\ell_1=\ell(\hat{\theta}_1,\hat{\theta}_2) \quad \ell_0=\ell(\tilde{\theta},\tilde{\theta}) \quad \Lambda = \frac{L(\tilde{\theta},\tilde{\theta})}{L(\hat{\theta}_1,\hat{\theta}_2)} = \exp(\ell_0-\ell_1)`,
            String.raw`$\ell_1 = ${texNumber(l1)}$, $\ell_0 = ${texNumber(l0)}$`,
          ),
          step(
            "Convert the likelihood loss to a reference statistic",
            "Even when $H_0$ is true, allowing an extra parameter improves a finite-sample maximised likelihood by chance. Under regularity conditions, a quadratic approximation of the log-likelihood around the true parameter yields Wilks’ theorem: twice the gain converges to a chi-square law with degrees of freedom equal to the number of removed constraints (here one).",
            String.raw`G^2 = -2\log\Lambda = 2(\ell_1-\ell_0) \xrightarrow{d} \chi^2_{2-1} \text{ under } H_0`,
            String.raw`$G^2 = 2(\ell_1-\ell_0) = ${texNumber(r.statistic)}$`,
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
    method: "sum",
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
      "Independent paired binary outcomes $(A_i,B_i)$ with cell probabilities $\\pi_{11}$, $\\pi_{10}$, $\\pi_{01}$, $\\pi_{00}$. Dependence within each pair is allowed.",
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
      "Under $H_0$ the two discordant outcomes have equal probabilities. Conditioning on discordance gives $P(A=1,B=0 \\mid \\text{discordant}) = \\frac{\\pi_{10}}{\\pi_{10}+\\pi_{01}} = \\frac{1}{2}$. Conditional on $m$ discordant observations, the count $b$ therefore has a $\\mathrm{Binomial}(m,1/2)$ distribution. The concordant counts drop out.",
    distributionFormula: String.raw`K \mid m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
    pValueFormula: {
      two: String.raw`p = P_0\left(\left|K-\frac{m}{2}\right| \ge \left|b-\frac{m}{2}\right|\right)`,
      greater: String.raw`p = P_0(K \ge b)`,
      less: String.raw`p = P_0(K \le b)`,
    },
    note: "This is the paired-binary counterpart to a sign test. The usual uncorrected asymptotic McNemar statistic $(b-c)^2/(b+c)$ has a $\\chi^2_1$ reference for many discordant pairs. The exact conditional version avoids that approximation.",
    compute(v, tail) {
      const m = v.b + v.c,
        pts = Array.from({ length: m + 1 }, (_, i) => ({ x: i, p: binomialMass(m, i, 0.5) })),
        r = exactReference(pts, v.b, tail, m / 2, `Binomial(${m}, 0.5)`, "b");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
        r.distribution.points,
        tail,
        "K",
        "b",
        String.raw`\frac{m}{2}`,
        m / 2,
      );
      return {
        ...r,
        summary: {
          reading: `If changes in either direction were equally likely, ${share(r.pValue)} of samples with ${m} changing pairs would have a number with A positive ${closenessValue}.`,
          assumptions: block(
            "The pairs are independent draws from one population. The two outcomes within a pair may be related. $\\pi_{10}$ is the probability that a pair is “A positive, B negative”, and $\\pi_{01}$ that it is “A negative, B positive”.",
          ),
          nullHypothesis: block(
            "A and B are positive equally often. Pairs that agree add equally to both, so this is the same as saying that the two kinds of disagreement are equally likely.",
            String.raw`H_0\colon \pi_{10} = \pi_{01}`,
          ),
          extreme: block(
            `Only pairs that disagree say anything about $H_0$. We observed $b$ with A positive and $c$ with B positive, and we take their total $m = b+c$ as given. $K$ is the number of them with A positive, observed as $b$. Under $H_0$ we expect half of the $m$ pairs. A result is at least as extreme if its $K$ is ${closeness}.`,
            region,
            String.raw`b = ${v.b} \quad c = ${v.c} \quad m = ${m} \quad ${regionValue}`,
          ),
          calculation: fairCoinSteps(regionValue, m, v.b, pts[v.b].p, r.pValue, {
            trial: "Given that a pair disagrees, each direction has probability $1/2$ under $H_0$",
            success: "with A positive",
          }),
        },
        steps: [
          step(
            "Identify the information about marginal equality",
            "For paired binary outcomes, the difference between the two marginal success rates is $\\pi_{10}-\\pi_{01}$. Concordant pairs contribute equally to both margins, so they cannot inform the direction of their difference. Only discordant pairs, the $b$ and $c$ cells, are relevant to the conditional test.",
            String.raw`H_0\colon \pi_{10} = \pi_{01} \quad M = b+c \quad K=b`,
            `$m = b+c = ${v.b}+${v.c} = ${m}$`,
          ),
          step(
            "Condition away the probability of discordance",
            "Under $H_0$, the two kinds of discordance have equal probabilities. Provided discordance has positive probability, its direction conditional on discordance is then a fair Bernoulli event. Conditioning on the total number of discordant pairs eliminates the unknown overall discordance rate; independence across pairs yields a binomial reference law.",
            String.raw`P_0(A=1,B=0 \mid \text{discordant}) = \frac{\pi_{10}}{\pi_{10}+\pi_{01}} = \frac{1}{2} \\ K \mid M=m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
            "$P_0(\\text{A positive, B negative} \\mid \\text{discordant}) = \\frac{1}{2}$",
          ),
          step(
            "Calculate the probability mass of every discordance count",
            "Given $m$ discordant pairs there are $2^m$ equally likely direction patterns. Exactly $\\binom{m}{k}$ have $k$ discordances in the selected direction (A positive, B negative). This counts the probability of each possible $K$ under $H_0$ without needing to model how often pairs agree.",
            String.raw`m_0(k) = \binom{m}{k}\left(\frac{1}{2}\right)^m \quad k=0,\ldots,m`,
            String.raw`$P_0(K=${v.b} \mid M=${m}) = \binom{${m}}{${v.b}}/2^{${m}} \approx ${texNumber(pts[v.b].p)}$`,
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
    method: "approximation",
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
      "A multinomial sample of $N$ independent observations classified by row $R$ and column $C$. Under independence $P(R=i,C=j) = \\alpha_i\\beta_j$. Fixed-row multinomial sampling instead tests homogeneity; the statistic is the same.",
    assumptions: [
      "Independent sampled units; each contributes one cell count.",
      "Categories are mutually exclusive.",
      "Expected counts are sufficiently large (small expected counts can invalidate the $\\chi^2$ approximation).",
    ],
    nullHypothesis: String.raw`$H_0\colon \pi_{ij} = \alpha_i\beta_j \text{ for all } i,j$`,
    alternative: "At least one joint cell probability differs from the product of the marginals.",
    statisticFormula: String.raw`E_{ij} = \frac{R_iC_j}{N} \\ X^2 = \sum_{i,j} \frac{(O_{ij}-E_{ij})^2}{E_{ij}}`,
    derivation:
      "The restricted MLEs are $\\hat{\\alpha}_i = R_i/N$ and $\\hat{\\beta}_j = C_j/N$, so $E_{ij} = N\\hat{\\alpha}_i\\hat{\\beta}_j$. Under $H_0$, centred count fluctuations are asymptotically multivariate normal. The quadratic form after removing fitted marginal directions is $\\chi^2$ with $(r-1)(c-1)$ degrees of freedom: $(rc-1)-[(r-1)+(c-1)]$.",
    distributionFormula: String.raw`X^2 \xrightarrow{d} \chi^2_{(r-1)(c-1)}`,
    pValueFormula: String.raw`p \approx P(\chi^2_{(r-1)(c-1)} \ge X^2_{\text{obs}})`,
    note: "This is a right-tail test because large discrepancies are evidence against independence. The $2 \\times 2$ uncorrected test is equivalent to the squared two-proportion z-score. For sparse tables, conditional exact or permutation methods may be appropriate.",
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
      const observed = texShort(q);
      return {
        ...r,
        summary: {
          reading: `If the two variables were independent, ${share(r.pValue)} of samples of this size would give an $X^2$ at least as large as ours, according to the $\\chi^2$ approximation.`,
          assumptions: block(
            "$N$ independent units are each counted in one cell of a table with $r$ rows and $c$ columns. A unit falls in row $i$ and column $j$ with probability $\\pi_{ij}$. The expected counts must not be too small, because the calculation is an approximation.",
            undefined,
            String.raw`r = ${nr} \quad c = ${nc} \quad N = ${N}`,
          ),
          nullHypothesis: block(
            "The row and the column of a unit are independent: each $\\pi_{ij}$ is the product of a row probability $\\alpha_i$ and a column probability $\\beta_j$. Nothing is said about the values of $\\alpha_i$ and $\\beta_j$.",
            String.raw`H_0\colon \pi_{ij} = \alpha_i\beta_j \text{ for all } i,j`,
          ),
          extreme: block(
            "$E_{ij}$ is the count we expect in a cell if the variables are independent, estimated from the row totals $R_i$ and the column totals $C_j$. $X^2$ adds up the squared differences between the observed counts $O_{ij}$ and these, each relative to $E_{ij}$. Any kind of dependence tends to make $X^2$ large, so only large values count as extreme.",
            String.raw`E_{ij} = \frac{R_iC_j}{N} \quad X^2 = \sum_{i,j} \frac{(O_{ij}-E_{ij})^2}{E_{ij}} \quad X^2 \ge x^2_{\text{obs}}`,
            String.raw`x^2_{\text{obs}} = ${observed}`,
          ),
          calculation: [
            block(
              "The probability we want is a sum over all tables with total $N$ that are extreme. Each table has a multinomial probability: the number of ways to place the units in the cells, times the probability of one such placement. ($X^2$ cannot be computed for a table with an empty row or column, but for large $N$ such tables have negligible probability.)",
              String.raw`P_0(X^2 \ge x^2_{\text{obs}}) = \sum_{\text{extreme tables}} \frac{N!}{\prod_{i,j} O_{ij}!} \prod_{i,j} (\alpha_i\beta_j)^{O_{ij}}`,
            ),
            chiSquareCurve(
              "We do not know $\\alpha_i$ and $\\beta_j$, but for large $N$ we do not need them. The scaled differences $(O_{ij}-E_{ij})/\\sqrt{E_{ij}}$ are then close to jointly normal. They add up to 0 in every row and column when weighted by $\\sqrt{E_{ij}}$, so only $\\nu = (r-1)(c-1)$ independent directions remain. $X^2$ behaves like a sum of $\\nu$ squared independent standard normal variables, whose density is the $\\chi^2$ distribution, the curve in the plot.",
              d,
            ),
            areaStep(
              String.raw`\int_{x^2_{\text{obs}}}^{\infty} f_{\nu}(u)\,du`,
              String.raw`\int_{${observed}}^{\infty} f_{${d}}(u)\,du`,
              r.pValue,
              String.raw`\approx`,
            ),
          ],
        },
        steps: [
          step(
            "Fit the independent categorical model",
            "Under the null, the joint cell probability factors into a row probability and a column probability. Maximising the restricted multinomial likelihood gives the empirical marginal proportions. The observed row and column totals thus determine the fitted null without fitting a separate parameter per cell.",
            String.raw`H_0\colon \pi_{ij} = \alpha_i\beta_j \quad \hat{\alpha}_i = \frac{R_i}{N} \quad \hat{\beta}_j = \frac{C_j}{N}`,
            `Row totals: ${R.join(", ")}; column totals: ${C.join(", ")}; $N = ${N}$`,
          ),
          step(
            "Translate fitted probabilities into expected counts",
            "Repeating the multinomial sampling under the fitted independent model would give an expected cell count of $N$ times its fitted probability. These expected counts are the null pattern against which the observed table is compared.",
            String.raw`E_{ij} = N\hat{\alpha}_i\hat{\beta}_j = \frac{R_iC_j}{N}`,
            E.map((a) => `[${a.map(f).join(", ")}]`).join("; "),
          ),
          step(
            "Measure the discrepancy on the scale of count fluctuations",
            "Large raw residuals are less surprising in high-count cells. Dividing squared residuals by expected counts standardises the discrepancies. The multinomial covariance is not diagonal, but on the appropriate constraint subspace this Pearson quadratic form is the relevant asymptotic squared-normal distance.",
            String.raw`X^2 = \sum_{i,j} \frac{(O_{ij}-E_{ij})^2}{E_{ij}}`,
            `$X^2 = ${texNumber(q)}$`,
          ),
          step(
            "Determine the limiting number of independent normal directions",
            "With $r \\times c$ cells, fixing the total leaves $rc-1$ free probabilities. Fitting $r-1$ row and $c-1$ column parameters removes their directions of variation. Under regularity and adequate expected counts, the remaining standardised normal directions give a chi-square limit with $(r-1)(c-1)$ degrees of freedom.",
            String.raw`\nu = (rc-1)-[(r-1)+(c-1)] = (r-1)(c-1) \\ X^2 \xrightarrow{d} \chi^2_\nu \text{ under } H_0`,
            String.raw`$\nu = (${nr}-1)(${nc}-1) = ${d}$`,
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
    method: "approximation",
    name: "χ² goodness-of-fit test",
    short: "Specified category probabilities",
    badge: "Asymptotic",
    ref: "χ²",
    fields: [
      textField("counts", "Observed counts", "24, 18, 32, 26"),
      textField("probs", "Null probabilities", "0.25, 0.25, 0.25, 0.25"),
    ],
    question: "Do observed category frequencies fit a completely specified probability model?",
    model:
      "$(O_1,\\ldots,O_k) \\sim \\mathrm{Multinomial}(N,(\\pi_1,\\ldots,\\pi_k))$, with fixed $N$.",
    assumptions: [
      "Independent categorical observations.",
      "Probabilities are specified before analysing the data and sum to one.",
      "All null probabilities are positive and expected counts adequately large.",
    ],
    nullHypothesis: String.raw`$H_0\colon \pi_i = \pi_i^0 \text{ for all } i$`,
    alternative: "The probability vector differs from $\\pi^0$.",
    statisticFormula: String.raw`E_i = N\pi_i^0 \quad X^2 = \sum_i \frac{(O_i-E_i)^2}{E_i}`,
    derivation:
      "The multinomial CLT gives centred Gaussian count fluctuations. Since $\\sum_i O_i = N$, only $k-1$ independent directions remain. Scaling by the null variances in the Pearson quadratic form gives an asymptotic $\\chi^2$ distribution on those directions.",
    distributionFormula: String.raw`X^2 \xrightarrow{d} \chi^2_{k-1}`,
    pValueFormula: String.raw`p \approx P(\chi^2_{k-1} \ge X^2_{\text{obs}})`,
    note: "When $q$ independent parameters are efficiently estimated from the same multinomial counts under appropriate regularity conditions, the usual reference degrees of freedom become $k-1-q$. This demonstration covers fixed probabilities only.",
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
      const observed = texShort(q),
        d = O.length - 1;
      return {
        ...r,
        summary: {
          reading: `If the stated probabilities were right, ${share(r.pValue)} of samples of this size would give an $X^2$ at least as large as ours, according to the $\\chi^2$ approximation.`,
          assumptions: block(
            "$N$ independent observations each fall into one of $k$ categories, into category $i$ with probability $\\pi_i$. The expected counts must not be too small, because the calculation is an approximation.",
            undefined,
            String.raw`N = ${N} \quad k = ${O.length}`,
          ),
          nullHypothesis: block(
            "The probabilities are particular values $\\pi_1^0,\\ldots,\\pi_k^0$, chosen before seeing the data.",
            String.raw`H_0\colon \pi_i = \pi_i^0 \text{ for all } i`,
            String.raw`(\pi_1^0,\ldots,\pi_k^0) = (${P.map(texShort).join(", ")})`,
          ),
          extreme: block(
            "$E_i$ is the expected count of category $i$ under $H_0$. $X^2$ adds up the squared differences between the observed counts $O_i$ and these, each relative to $E_i$. Any departure from the stated probabilities tends to make $X^2$ large, so only large values count as extreme.",
            String.raw`E_i = N\pi_i^0 \quad X^2 = \sum_i \frac{(O_i-E_i)^2}{E_i} \quad X^2 \ge x^2_{\text{obs}}`,
            String.raw`x^2_{\text{obs}} = ${observed}`,
          ),
          calculation: [
            block(
              "The probability we want is a sum over all sets of counts with total $N$ that are extreme. Each has a multinomial probability: the number of ways to place the observations in the categories, times the probability of one such placement.",
              String.raw`P_0(X^2 \ge x^2_{\text{obs}}) = \sum_{\text{extreme counts}} \frac{N!}{\prod_i O_i!} \prod_i (\pi_i^0)^{O_i}`,
            ),
            chiSquareCurve(
              "$H_0$ fixes every probability here, so this sum could be computed exactly, but it can have very many terms. For large $N$ the scaled differences $(O_i-E_i)/\\sqrt{E_i}$ are close to jointly normal. The differences $O_i-E_i$ add up to 0, so only $\\nu = k-1$ independent directions remain. $X^2$ behaves like a sum of $\\nu$ squared independent standard normal variables, whose density is the $\\chi^2$ distribution, the curve in the plot.",
              d,
            ),
            areaStep(
              String.raw`\int_{x^2_{\text{obs}}}^{\infty} f_{\nu}(u)\,du`,
              String.raw`\int_{${observed}}^{\infty} f_{${d}}(u)\,du`,
              r.pValue,
              String.raw`\approx`,
            ),
          ],
        },
        steps: [
          step(
            "Specify the multinomial distribution under the null",
            "The null fixes all category probabilities, so an independent sample of $N$ observations would have expected counts $N\\pi_i^0$. Unlike the independence test, no probabilities are fitted from the observed categories in this demonstration.",
            String.raw`(O_1,\ldots,O_k) \sim \mathrm{Multinomial}(N,\pi_1^0,\ldots,\pi_k^0) \\ E_i = N\pi_i^0`,
            `$N = ${N}$; $E$ = [${E.map(f).join(", ")}]`,
          ),
          step(
            "Compare observed counts with the null pattern",
            "Sampling produces deviations even when the specified probabilities are correct. The Pearson statistic squares and weights these deviations by expected counts. Under the multinomial CLT, the vector of standardised count deviations is approximately Gaussian.",
            String.raw`X^2 = \sum_{i=1}^k \frac{(O_i-E_i)^2}{E_i}`,
            `$X^2 = ${texNumber(q)}$`,
          ),
          step(
            "Derive the chi-square reference dimension",
            "The counts sum to $N$, so their deviations cannot vary independently: their sum is zero. The normalised Gaussian fluctuation has $k-1$ independent directions; its squared norm tends to chi-square with $k-1$ degrees of freedom. No further dimensions are removed because the category probabilities were specified, not fitted.",
            String.raw`\sum_i (O_i-E_i) = 0 \quad \nu = k-1 \quad X^2 \xrightarrow{d} \chi^2_\nu`,
            String.raw`$\nu = ${O.length - 1}$`,
          ),
          continuousTailStep(r, { variable: "X^2", observed: "x^2", approximate: true }),
        ],
        warning: Math.min(...E) < 5 ? "Some expected counts are below 5." : null,
      };
    },
  }),
];
