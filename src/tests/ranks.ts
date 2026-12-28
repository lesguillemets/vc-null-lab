import { chiSquareReference, exactReference } from "../core/calibration.js";
import { continuousTailStep, discreteTailStep, step } from "../core/derivation.js";
import { binomialMass, logChoose } from "../core/distributions.js";
import { rankSumDistribution, signedRankDistribution } from "../core/exact.js";
import { defineTest, textField } from "../core/inputs.js";
import {
  check,
  decimalDifference,
  formatNumber as f,
  mean,
  parseNumberList,
  ranks,
  sum,
} from "../core/statistics.js";
import { block, share, texChoose, texNumber, texShort } from "../core/summary.js";
import { threeGroupFields } from "./shared.js";
import {
  areaStep,
  chiSquareCurve,
  countingStep,
  discreteRegion,
  fairCoinSteps,
} from "./summaries.js";
export const ranksTests = [
  defineTest({
    id: "mann-whitney",
    group: "Ranks & randomisation",
    method: "share",
    name: "Mann–Whitney U test",
    short: "Independent rank comparison",
    badge: "Exact (permutation)",
    ref: "Permutation",
    fields: [
      textField("a", "Group A", "5, 7, 8, 9, 10", "Up to 12 per group."),
      textField("b", "Group B", "2, 4, 5, 6, 8", "Up to 12 per group."),
    ],
    tails: true,
    question: "Are two independent samples exchangeable under a common outcome distribution?",
    model:
      "Independent $X_1,\\ldots,X_n \\sim F$ and $Y_1,\\ldots,Y_m \\sim G$. Under equal distributions, pooled sample labels are exchangeable.",
    assumptions: [
      "Independent observations within and between groups.",
      "Outcomes have an ordinal ordering.",
      "Null exchangeability: identical outcome distributions. Midranks handle ties; the exact conditional permutation law includes them.",
    ],
    nullHypothesis: String.raw`$H_0\colon F = G$`,
    alternative:
      "The distributions differ in the rank-ordering contrast; directional alternatives correspond to larger or smaller $U$.",
    statisticFormula: String.raw`R_1 = \sum \text{ranks of } X \text{ in the pooled sample} \\ U = R_1-\frac{n(n+1)}{2} = \sum_{i,j} \left[I(X_i>Y_j)+\frac{1}{2}I(X_i=Y_j)\right]`,
    derivation:
      "Conditional on the pooled observations and group sizes, every selection of $n$ of the $n+m$ labels as group A is equally likely under $H_0$. Recompute $U$ for each allocation. Dynamic programming counts the number of label assignments giving each rank sum; divide by $\\binom{n+m}{n}$. This gives the finite-sample conditional null distribution without a variance estimate or asymptotic normal approximation.",
    distributionFormula: String.raw`P_0(U=u \mid \text{pooled data}) = \frac{\#\{\text{allocations with } U=u\}}{\binom{n+m}{n}}`,
    pValueFormula: {
      two: String.raw`p = P_0\left(\left|U-\frac{nm}{2}\right| \ge \left|U_{\text{obs}}-\frac{nm}{2}\right|\right)`,
      greater: String.raw`p = P_0(U \ge U_{\text{obs}})`,
      less: String.raw`p = P_0(U \le U_{\text{obs}})`,
    },
    note: "This is not generally a test of equality of medians. Interpreting a significant result as a location shift requires additional assumptions about shape. The exact permutation two-sided definition uses distance from $E_0[U]$; other software may use doubled minimum tail or asymptotic tie corrections.",
    compute(v, tail) {
      const x = parseNumberList(v.a, 2, 12),
        y = parseNumberList(v.b, 2, 12),
        n = x.length,
        m = y.length,
        R = ranks(x.concat(y)),
        u = sum(R.slice(0, n)) - (n * (n + 1)) / 2,
        pts = rankSumDistribution(R, n),
        r = exactReference(pts, u, tail, (n * m) / 2, "Conditional rank-sum null", "U");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
          r.distribution.points,
          tail,
          "U",
          String.raw`u_{\text{obs}}`,
          String.raw`\frac{nm}{2}`,
          (n * m) / 2,
        ),
        total = Math.round(Math.exp(logChoose(n + m, n)));
      return {
        ...r,
        summary: {
          reading: `If both groups came from the same distribution, all ways to assign these ranks to the groups would be equally likely, and ${share(r.pValue)} of them give a $U$ ${closenessValue}.`,
          assumptions: block(
            "The $n$ values in group A are draws from a distribution $F$, and the $m$ values in group B from a distribution $G$. All are independent. $F$ and $G$ can have any shape.",
            undefined,
            String.raw`n = ${n} \quad m = ${m}`,
          ),
          nullHypothesis: block("The two distributions are the same.", String.raw`H_0\colon F = G`),
          extreme: block(
            `Rank all $n+m$ values together. We take these ranks as given, and ask only which of them went to group A. Compare every value in A with every value in B. $U$ counts the pairs in which the A value is larger, with a tie counting as one half. Under $H_0$ we expect half of the $nm$ pairs. An assignment is at least as extreme if its $U$ is ${closeness}, $u_{\\text{obs}}$.`,
            region,
            String.raw`u_{\text{obs}} = ${texNumber(u)} \quad \frac{nm}{2} = ${texNumber((n * m) / 2)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "Under $H_0$ all $n+m$ values are draws from the same distribution, so nothing distinguishes the values in A from those in B. Any $n$ of the $n+m$ ranks are equally likely to be the ones in A.",
              String.raw`P_0(\text{one assignment}) = \frac{1}{\binom{n+m}{n}}`,
              texChoose(n + m, n),
            ),
            countingStep(
              "The p-value is the share of assignments that are extreme: compute $U$ for each one, and count.",
              "assignments",
              String.raw`\binom{n+m}{n}`,
              Math.round(r.pValue * total),
              total,
            ),
          ],
        },
        steps: [
          step(
            "Condition on pooled ranks rather than an outcome distribution",
            "Under identical group distributions, the observed pooled values could have received any allocation of group labels with the fixed sample sizes. Their ranks, including midranks for ties, can therefore be held fixed. This eliminates the unknown common outcome distribution from the conditional comparison.",
            String.raw`R_i = \mathrm{rank}(Z_i) \quad Z = (X_1,\ldots,X_n,Y_1,\ldots,Y_m)`,
            "Ranks A = [" +
              R.slice(0, n).map(f).join(", ") +
              "]; ranks B = [" +
              R.slice(n).map(f).join(", ") +
              "]",
          ),
          step(
            "Choose a contrast that detects systematically higher ranks",
            "The smallest possible rank sum for $n$ observations without ties is $n(n+1)/2$. Subtracting it gives $U$, equivalently the number of pairwise wins for $X$ plus half the ties. Under exchangeable group labels, each pair is equally likely to favour either group, giving null centre $nm/2$.",
            String.raw`U = \sum_{i \in A} R_i-\frac{n(n+1)}{2} = \sum_{i,j} \left[I(X_i>Y_j)+\frac{1}{2}I(X_i=Y_j)\right] \\ E_0[U] = \frac{nm}{2}`,
            String.raw`$R_1 = ${texNumber(sum(R.slice(0, n)))}$; $U = ${texNumber(sum(R.slice(0, n)))}-\frac{${n}(${n}+1)}{2} = ${texNumber(u)}$; $E_0[U] = ${texNumber((n * m) / 2)}$`,
          ),
          step(
            "Construct the exact probability mass from all label allocations",
            "There are $\\binom{n+m}{n}$ equally likely ways to choose the $n$ group-A labels under the null. Recalculate $U$ for each assignment (the implementation counts them by dynamic programming on rank sums). Distinct assignments can give the same $U$; its probability is their multiplicity divided by the total number of assignments.",
            String.raw`m_0(u) = \frac{\#\{A\colon |A|=n, U(A)=u\}}{\binom{n+m}{n}}`,
            `$${texChoose(n + m, n)}$; ${pts.length} possible values of $U$`,
          ),
          discreteTailStep(r, {
            variable: "U",
            point: "u",
            centre: String.raw`\frac{nm}{2}`,
            conditioning: String.raw`\text{pooled ranks}`,
            assignments: Math.round(Math.exp(logChoose(n + m, n))),
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "wilcoxon",
    group: "Ranks & randomisation",
    method: "share",
    name: "Wilcoxon signed-rank test",
    short: "Paired rank comparison",
    badge: "Exact (sign randomisation)",
    ref: "Sign flips",
    fields: [
      textField("a", "Before / condition A", "4, 6, 5, 8, 7, 10, 9, 6", "Up to 24 pairs."),
      textField("b", "After / condition B", "7, 7, 7, 6, 9, 11, 12, 5"),
    ],
    tails: true,
    question: "Are paired differences symmetrically distributed about zero?",
    model:
      "Independent differences $D_i = B_i-A_i$ from a common distribution symmetric about zero under $H_0$.",
    assumptions: [
      "Independent pairs and meaningful signed differences.",
      "Under $H_0$, conditional on the nonzero absolute differences, each sign is independently equally likely. Symmetry implies this.",
      "This variant drops zero differences and uses midranks for ties.",
    ],
    nullHypothesis: String.raw`$H_0\colon D \text{ has a distribution symmetric about } 0$`,
    alternative: "A tendency for the signed ranks to be shifted away from their null centre.",
    statisticFormula: String.raw`r_i = \mathrm{rank}(|D_i|) \text{, excluding zero differences} \quad W^+ = \sum_{D_i>0} r_i`,
    derivation:
      "Condition on all nonzero absolute differences. Symmetry implies that all $2^m$ sign assignments are equally likely, where $m$ is the number of nonzero differences. The absolute-rank vector is now fixed. Enumerate possible sums of positive ranks using subset-sum dynamic programming. Ties share a midrank and are included in this conditional distribution.",
    distributionFormula: String.raw`P_0(W^+=w \mid |D|) = \frac{\#\{\text{sign assignments with } W^+=w\}}{2^m}`,
    pValueFormula: {
      two: String.raw`p = P_0\left(\left|W^+-\frac{m(m+1)}{4}\right| \ge \left|W^+_{\text{obs}}-\frac{m(m+1)}{4}\right|\right)`,
      greater: String.raw`p = P_0(W^+ \ge W^+_{\text{obs}})`,
      less: String.raw`p = P_0(W^+ \le W^+_{\text{obs}})`,
    },
    note: "The null is stronger than merely $\\mathrm{median}(D) = 0$. If differences are asymmetric, sign exchangeability conditional on magnitude need not hold. Software sometimes uses a normal approximation or a distinct rule for zero differences and ties.",
    compute(v, tail) {
      const x = parseNumberList(v.a, 2, 24),
        y = parseNumberList(v.b, 2, 24);
      check(x.length === y.length, "Both lists must have equal length.");
      const d = y.map((z, i) => decimalDifference(z, x[i])).filter((z) => z !== 0),
        m = d.length;
      check(m > 0, "At least one nonzero difference is required.");
      const rr = ranks(d.map(Math.abs)),
        w = sum(rr.filter((_, i) => d[i] > 0)),
        pts = signedRankDistribution(rr),
        r = exactReference(pts, w, tail, (m * (m + 1)) / 4, "Conditional signed-rank null", "W⁺");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
        r.distribution.points,
        tail,
        "W^+",
        String.raw`w_{\text{obs}}`,
        String.raw`\frac{m(m+1)}{4}`,
        (m * (m + 1)) / 4,
      );
      return {
        ...r,
        summary: {
          reading: `If changes were symmetric about 0, all ways to give signs to these ranks would be equally likely, and ${share(r.pValue)} of them give a $W^+$ ${closenessValue}.`,
          assumptions: block(
            "Each pair gives one difference $D_i = B_i-A_i$. The differences are independent draws from one distribution.",
          ),
          nullHypothesis: block(
            "This distribution is symmetric about 0: a difference of a given size is as likely to be positive as negative. Its shape can otherwise be anything.",
            String.raw`H_0\colon D \text{ and } -D \text{ have the same distribution}`,
          ),
          extreme: block(
            `Differences of 0 are dropped, which leaves $m$. We take the sizes $|D_i|$ as given, and ask only about the signs. Rank the differences by size, ignoring the sign. $W^+$ is the sum of the ranks of the positive ones. Under $H_0$ we expect half of the total rank sum $m(m+1)/2$. A set of signs is at least as extreme if its $W^+$ is ${closeness}, $w_{\\text{obs}}$.`,
            region,
            String.raw`m = ${m} \quad w_{\text{obs}} = ${texNumber(w)} \quad \frac{m(m+1)}{4} = ${texNumber((m * (m + 1)) / 4)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "By symmetry, a difference of a given size is equally likely to be positive or negative. The differences are independent, so every one of the $2^m$ patterns of signs is equally likely.",
              String.raw`P_0(\text{one pattern}) = \left(\frac{1}{2}\right)^m`,
              `2^{${m}} = ${2 ** m}`,
            ),
            countingStep(
              "The p-value is the share of patterns that are extreme: add up the positive ranks in each one, and count.",
              "patterns",
              "2^m",
              Math.round(r.pValue * 2 ** m),
              2 ** m,
            ),
          ],
        },
        steps: [
          step(
            "Condition on the magnitudes of nonzero paired changes",
            "The null assumes that positive and negative signs are equally likely conditional on each nonzero magnitude. Zero differences do not have a sign and are dropped in this variant. Holding the absolute differences fixed makes their midranks fixed, leaving only their signs random.",
            String.raw`D_i = B_i-A_i \quad m = \#\{D_i \ne 0\} \quad r_i = \mathrm{rank}(|D_i|) \text{ for } D_i \ne 0`,
            `$D$ = [${d.map(f).join(", ")}]; ranks of $|D|$ = [${rr.map(f).join(", ")}]`,
          ),
          step(
            "Choose the sum of the positive ranks",
            "A positive sign contributes its rank and a negative sign contributes zero. Large positive changes thus have more influence than small ones. If each sign is a fair coin under $H_0$, the expected sum is half the total rank sum, $m(m+1)/4$.",
            String.raw`W^+ = \sum_i r_iI(D_i>0) \quad E_0[W^+ \mid |D|] = \frac{1}{2}\sum_i r_i = \frac{m(m+1)}{4}`,
            `$W^+ = ${texNumber(w)}$; $E_0[W^+] = ${texNumber((m * (m + 1)) / 4)}$`,
          ),
          step(
            "Obtain the exact conditional distribution by sign randomisation",
            "Independence of pairs and conditional sign symmetry make all $2^m$ sign vectors equally likely. Each yields a positive rank sum. Count the vectors yielding each possible statistic, including multiplicities from tied ranks, and divide by $2^m$. This is a conditional reference law, not a normal approximation.",
            String.raw`m_0(w) = \frac{\#\{s \in \{-1,+1\}^m\colon W^+(s)=w\}}{2^m}`,
            `$2^{${m}} = ${texNumber(2 ** m)}$ patterns; ${pts.length} distinct values of $W^+$`,
          ),
          discreteTailStep(r, {
            variable: "W^+",
            point: "w",
            centre: String.raw`\frac{m(m+1)}{4}`,
            conditioning: "|D|",
            assignments: 2 ** m,
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "sign",
    group: "Ranks & randomisation",
    method: "sum",
    name: "Paired sign test",
    short: "Direction of paired differences",
    badge: "Exact (conditional)",
    ref: "Binomial",
    fields: [
      textField("a", "Before / condition A", "4, 6, 5, 8, 7, 10, 9, 6"),
      textField("b", "After / condition B", "7, 7, 7, 6, 9, 11, 12, 5"),
    ],
    tails: true,
    question: "Are nonzero changes equally likely to be positive or negative?",
    model:
      "Independent paired differences $D_i$. Condition on the number $m$ of nonzero differences.",
    assumptions: [
      "Independent pairs.",
      "Only the sign of each nonzero difference matters.",
      "Under $H_0$ conditional on a nonzero difference, positive and negative signs are equally probable.",
    ],
    nullHypothesis: String.raw`$H_0\colon P(D>0 \mid D \ne 0) = 1/2$`,
    alternative: "Positive and negative nonzero differences do not have equal probabilities.",
    statisticFormula: String.raw`m = \#\{D_i \ne 0\} \quad K = \#\{D_i > 0\}`,
    derivation:
      "Under $H_0$ each nonzero difference gives an independent $\\mathrm{Bernoulli}(1/2)$ sign. Hence, conditional on $m$, exactly the same binomial probability calculation as the fair-coin test applies. No symmetry of magnitudes is required.",
    distributionFormula: String.raw`K \mid m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
    pValueFormula: {
      two: String.raw`p = P_0\left(\left|K-\frac{m}{2}\right| \ge \left|K_{\text{obs}}-\frac{m}{2}\right|\right)`,
      greater: String.raw`p = P_0(K \ge K_{\text{obs}})`,
      less: String.raw`p = P_0(K \le K_{\text{obs}})`,
    },
    note: "For continuous differences, the null corresponds to zero being a median. With a point mass at zero, dropping zeros tests balance among nonzero differences specifically. The sign test sacrifices magnitude information but has weaker assumptions than the signed-rank test.",
    compute(v, tail) {
      const x = parseNumberList(v.a),
        y = parseNumberList(v.b);
      check(x.length === y.length, "Both lists must have equal length.");
      const d = y.map((z, i) => decimalDifference(z, x[i])).filter((z) => z !== 0),
        m = d.length,
        k = d.filter((z) => z > 0).length;
      check(m > 0, "At least one nonzero difference is required.");
      const pts = Array.from({ length: m + 1 }, (_, i) => ({ x: i, p: binomialMass(m, i, 0.5) })),
        r = exactReference(pts, k, tail, m / 2, `Binomial(${m}, 0.5)`, "K");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
        r.distribution.points,
        tail,
        "K",
        String.raw`k_{\text{obs}}`,
        String.raw`\frac{m}{2}`,
        m / 2,
      );
      return {
        ...r,
        summary: {
          reading: `If increases and decreases were equally likely, ${share(r.pValue)} of samples with ${m} nonzero changes would have a number of increases ${closenessValue}.`,
          assumptions: block(
            "Each pair gives one difference $D_i = B_i-A_i$. The differences are independent draws from one distribution, which can have any shape.",
          ),
          nullHypothesis: block(
            "A difference that is not 0 is equally likely to be positive or negative. Nothing is said about the sizes.",
            String.raw`H_0\colon P(D>0 \mid D \ne 0) = \frac{1}{2}`,
          ),
          extreme: block(
            `We take the number $m$ of nonzero differences as given. $K$ is the number of positive ones. Under $H_0$ we expect half of the $m$. A result is at least as extreme if its $K$ is ${closeness}, $k_{\\text{obs}}$.`,
            region,
            String.raw`m = ${m} \quad k_{\text{obs}} = ${k} \quad ${regionValue}`,
          ),
          calculation: fairCoinSteps(regionValue, m, k, pts[k].p, r.pValue, {
            trial: "Each nonzero difference is positive with probability $1/2$ under $H_0$",
            success: "with a positive difference",
          }),
        },
        steps: [
          step(
            "Condition on the changes to which a sign can be assigned",
            "A zero change counts as neither positive nor negative. The null here concerns balance among nonzero changes, rather than their magnitudes. Conditioning on the number of nonzero differences removes the unknown probability of a zero difference.",
            String.raw`D_i = B_i-A_i \quad M = \#\{D_i \ne 0\}`,
            `$m = ${m}$`,
          ),
          step(
            "Derive a binomial statistic under the sign-balance null",
            "Given nonzero change, $H_0$ assigns probability $1/2$ to either sign. Independent pairs therefore give $m$ independent fair Bernoulli signs conditional on $M=m$. Counting positives is sufficient to represent their imbalance.",
            String.raw`H_0\colon P(D>0 \mid D \ne 0) = \frac{1}{2} \\ K = \sum_{D_i \ne 0} I(D_i>0) \quad K \mid M=m \sim \mathrm{Binomial}\left(m,\frac{1}{2}\right)`,
            `$K = ${k}$`,
          ),
          step(
            "Assign probabilities to all hypothetical sign counts",
            "Each pattern of $m$ signs has probability $2^{-m}$. There are $\\binom{m}{k}$ patterns with $k$ positives, so their combined probability gives the mass function. It has centre $m/2$ without assuming symmetry for the magnitudes.",
            String.raw`m_0(k) = \frac{\binom{m}{k}}{2^m} \quad k=0,\ldots,m \quad E_0[K \mid M=m] = \frac{m}{2}`,
            String.raw`$P_0(K=${k} \mid M=${m}) = \binom{${m}}{${k}}/2^{${m}} \approx ${texNumber(pts[k].p)}$`,
          ),
          discreteTailStep(r, {
            variable: "K",
            point: "k",
            centre: String.raw`\frac{m}{2}`,
            conditioning: "M=m",
          }),
        ],
      };
    },
  }),
  defineTest({
    id: "kruskal",
    group: "Ranks & randomisation",
    method: "approximation",
    name: "Kruskal–Wallis test",
    short: "Three independent rank samples",
    badge: "Asymptotic",
    ref: "χ²",
    fields: threeGroupFields,
    question: "Do independent groups differ in their rank distributions?",
    model:
      "Independent samples of ordinal or continuous outcomes, with pooled rank labels exchangeable under a common distribution.",
    assumptions: [
      "Independent observations within and across groups.",
      "Identical distributions under the null; rank comparisons need meaningful ordering.",
      "Large enough group sizes for chi-square calibration; midranks and a tie correction are used.",
    ],
    nullHypothesis: String.raw`$H_0\colon F_1 = F_2 = \ldots = F_k$`,
    alternative: "A group has a systematically different rank profile.",
    statisticFormula: String.raw`R_j = \text{sum of pooled midranks in group } j \\ H^* = \frac{12}{N(N+1)}\sum_j \frac{R_j^2}{n_j}-3(N+1) \\ C = 1-\frac{\sum (t^3-t)}{N^3-N} \quad H = \frac{H^*}{C}`,
    derivation:
      "Conditional on the pooled ranks, label exchangeability makes every group’s mean rank centre at $(N+1)/2$. Under $H_0$ the vector of group rank sums is asymptotically multivariate normal with one linear constraint (the total rank sum is fixed). The standardised quadratic form has asymptotic $\\chi^2$ rank $k-1$. Ties reduce the variance of pooled ranks; the displayed correction accounts for their multiplicities $t$.",
    distributionFormula: String.raw`H \xrightarrow{d} \chi^2_{k-1} \text{ under } H_0`,
    pValueFormula: String.raw`p \approx P(\chi^2_{k-1} \ge H_{\text{obs}})`,
    note: "The test is often described as a nonparametric ANOVA, but its distributional null differs from equality of means. A location or median interpretation requires additional shape assumptions. For small groups, an exact permutation calibration can replace $\\chi^2$.",
    compute(v) {
      let a = [parseNumberList(v.a), parseNumberList(v.b), parseNumberList(v.c)],
        all = a.flat(),
        N = all.length,
        ranksAll = ranks(all),
        k = a.length,
        pos = 0,
        R = a.map((g) => {
          const s = sum(ranksAll.slice(pos, pos + g.length));
          pos += g.length;
          return s;
        });
      const freq = new Map();
      for (const x of all) freq.set(x, (freq.get(x) || 0) + 1);
      const C = 1 - sum([...freq.values()].map((t) => t ** 3 - t)) / (N ** 3 - N);
      check(C > 0, "All observations are tied.");
      const H0 = (12 / (N * (N + 1))) * sum(R.map((x, i) => (x * x) / a[i].length)) - 3 * (N + 1),
        H = Math.max(0, H0 / C),
        r = chiSquareReference(H, k - 1);
      const observed = texShort(H),
        d = k - 1;
      return {
        ...r,
        symbol: "H",
        summary: {
          reading: `If all groups came from the same distribution, ${share(r.pValue)} of samples of these sizes would give an $H$ at least as large as ours, according to the $\\chi^2$ approximation.`,
          assumptions: block(
            "There are $k$ groups with $n_1,\\ldots,n_k$ observations, $N$ in all. Group $j$ has distribution $F_j$, which can have any shape. All observations are independent. The groups must not be too small, because the calculation is an approximation.",
            undefined,
            String.raw`k = ${k} \quad N = ${N}`,
          ),
          nullHypothesis: block(
            "All the distributions are the same.",
            String.raw`H_0\colon F_1 = \ldots = F_k`,
          ),
          extreme: block(
            "Rank all $N$ values together. $\\bar{R}_j$ is the mean rank of group $j$, and $S_R^2$ is the sample variance of all the ranks. $H$ measures how far the group mean ranks are from the overall mean rank $(N+1)/2$. If some groups tend to have larger values than others, $H$ tends to be large, so only large values count as extreme.",
            String.raw`H = \frac{1}{S_R^2}\sum_j n_j\left(\bar{R}_j-\frac{N+1}{2}\right)^2 \quad H \ge h_{\text{obs}}`,
            String.raw`h_{\text{obs}} = ${observed}`,
          ),
          calculation: [
            block(
              "Under $H_0$ every way to assign the $N$ ranks to groups of these sizes is equally likely. The probability we want is the share of assignments that are extreme.",
              String.raw`P_0(H \ge h_{\text{obs}}) = \frac{\#\{\text{extreme assignments}\}}{\frac{N!}{n_1! \ldots n_k!}}`,
            ),
            chiSquareCurve(
              "There are usually too many assignments to go through, so this test uses an approximation. For large groups the mean ranks are close to jointly normal. The rank total is fixed, so only $\\nu = k-1$ of them vary independently. $H$ behaves like a sum of $\\nu$ squared independent standard normal variables, whose density is the $\\chi^2$ distribution, the curve in the plot.",
              d,
            ),
            areaStep(
              String.raw`\int_{h_{\text{obs}}}^{\infty} f_{\nu}(u)\,du`,
              String.raw`\int_{${observed}}^{\infty} f_{${d}}(u)\,du`,
              r.pValue,
              String.raw`\approx`,
            ),
          ],
        },
        steps: [
          step(
            "Generate the rank contrasts that would fluctuate under exchangeability",
            "If all groups have the same distribution, each group is a random allocation of the pooled ranks. Consequently each group mean rank has null expectation $(N+1)/2$, regardless of its size. Rank sums encode deviations of the groups from this null pattern.",
            String.raw`R_j = \sum_{i \in \text{group } j} \mathrm{rank}(Z_i) \quad E_0[R_j] = \frac{n_j(N+1)}{2}`,
            `$R$ = [${R.map(f).join(", ")}]; $N = ${N}$`,
          ),
          step(
            "Measure the combined standardised rank discrepancy",
            "A group with a very high or low average rank contributes evidence against the common-distribution null. Weight squared deviations by group size and scale by the no-tie rank variance. The result is algebraically equivalent to the usual Kruskal–Wallis quadratic form.",
            String.raw`H^* = \frac{12}{N(N+1)}\sum_j n_j\left(\frac{R_j}{n_j}-\frac{N+1}{2}\right)^2 \\ = \frac{12}{N(N+1)}\sum_j \frac{R_j^2}{n_j}-3(N+1)`,
            `$H^* = ${texNumber(H0)}$`,
          ),
          step(
            "Account for the variance lost through tied ranks",
            "Replacing tied values with their average ranks reduces the spread of the pooled rank vector. The tie correction is the ratio of the actual pooled rank variance to the variance without ties; $t$ denotes the number of observations in a tied block. Dividing $H^*$ by this factor restores the appropriate standardised scale.",
            String.raw`C = 1-\frac{\sum_{\text{tie blocks } t} (t^3-t)}{N^3-N} \quad H = \frac{H^*}{C}`,
            `$C = ${texNumber(C)}$; $H = ${texNumber(H)}$`,
          ),
          step(
            "Use the limiting rank-sum distribution",
            "As group sizes grow under exchangeability, the vector of centred rank sums has a multivariate normal limiting law. The total pooled rank sum is fixed, so only $k-1$ independent group contrasts remain. Their normalised quadratic form tends to chi-square with $k-1$ degrees of freedom; small samples may instead require exact permutation.",
            String.raw`\sum_j R_j = \frac{N(N+1)}{2} \quad \nu = k-1 \quad H \xrightarrow{d} \chi^2_\nu \text{ under } H_0`,
            String.raw`$\nu = ${k - 1}$`,
          ),
          continuousTailStep(
            { ...r, symbol: "H" },
            { variable: "H", observed: "h", approximate: true },
          ),
        ],
        warning: a.some((g) => g.length < 5)
          ? "Small group: the chi-square approximation may be poor."
          : null,
      };
    },
  }),
  defineTest({
    id: "permutation",
    group: "Ranks & randomisation",
    method: "share",
    name: "Permutation test of mean difference",
    short: "Raw-data label randomisation",
    badge: "Exact (permutation)",
    ref: "Permutation",
    fields: [
      textField("a", "Group A", "4, 6, 7, 8, 10", "2–10 observations per group, ≤16 total."),
      textField("b", "Group B", "2, 4, 4, 5, 7", "2–10 observations per group, ≤16 total."),
    ],
    tails: true,
    question:
      "Is the observed difference between sample means unusual among all label allocations?",
    model:
      "Two independent samples from identical distributions under $H_0$, or a completely randomised experiment under a sharp no-effect null.",
    assumptions: [
      "Under the null the labels are exchangeable given the pooled data and fixed sizes.",
      "Independent observations for the two-sample observational model.",
      "For randomised experiments, permutations must reflect the actual assignment mechanism.",
    ],
    nullHypothesis: String.raw`$H_0\colon F = G$ (or sharp no individual treatment effect in a randomised experiment)`,
    alternative:
      "The mean-difference statistic tends to be extreme relative to exchangeable allocations.",
    statisticFormula: String.raw`T = \bar{X}-\bar{Y}`,
    derivation:
      "Under the null, the observed data values can be held fixed while reallocating $n$ of $N$ observations to A. There are $\\binom{N}{n}$ equally likely assignments. Compute a mean difference for every allocation; the observed absolute statistic is compared with the absolute differences of all allocations. The resulting conditional distribution has no unknown nuisance parameter.",
    distributionFormula: String.raw`P_0(T=t \mid \text{pooled data}) = \frac{\#\{\text{allocations yielding } t\}}{\binom{N}{n}}`,
    pValueFormula: {
      two: String.raw`p = \frac{\#\{\text{allocations}\colon |T| \ge |t_{\text{obs}}|\}}{\binom{N}{n}}`,
      greater: String.raw`p = \frac{\#\{\text{allocations}\colon T \ge t_{\text{obs}}\}}{\binom{N}{n}}`,
      less: String.raw`p = \frac{\#\{\text{allocations}\colon T \le t_{\text{obs}}\}}{\binom{N}{n}}`,
    },
    note: "Unstudentised label permutation is exactly calibrated under exchangeability, not merely equality of population means if variances or shapes differ. This demonstration fully enumerates a small sample; larger problems can use Monte Carlo permutations with an appropriate p-value correction.",
    compute(v, tail) {
      const x = parseNumberList(v.a, 2, 10),
        y = parseNumberList(v.b, 2, 10),
        pooled = x.concat(y),
        // A common shift does not change T; removing it avoids cancellation error.
        g = pooled.map((z) => decimalDifference(z, pooled[0])),
        scale = Math.max(...g.map(Math.abs)),
        N = g.length,
        n = x.length,
        m = y.length;
      check(N <= 16, "Exact enumeration is limited to 16 total observations.");
      let total = sum(g),
        contrast = (s: number) => {
          const t = Number((s / n - (total - s) / m).toPrecision(12));
          return Math.abs(t) < 1e-12 * scale ? 0 : t;
        },
        obs = contrast(sum(g.slice(0, n))),
        M = new Map<number, number>(),
        count = 0;
      function enumerate(i: number, k: number, s: number) {
        if (k === n) {
          const t = contrast(s);
          M.set(t, (M.get(t) || 0) + 1);
          count++;
          return;
        }
        if (N - i < n - k) return;
        enumerate(i + 1, k + 1, s + g[i]);
        enumerate(i + 1, k, s);
      }
      enumerate(0, 0, 0);
      const pts = [...M].map(([x, c]) => ({ x, p: c / count })).sort((a, b) => a.x - b.x),
        r = exactReference(pts, obs, tail, 0, "Conditional label-permutation null", "T");
      const { closeness, closenessValue, region, regionValue } = discreteRegion(
        r.distribution.points,
        tail,
        "T",
        String.raw`t_{\text{obs}}`,
      );
      return {
        ...r,
        summary: {
          reading: `If both groups came from the same distribution, all ways to divide these values into the groups would be equally likely, and ${share(r.pValue)} of them give a difference in means ${closenessValue}.`,
          assumptions: block(
            "The $n$ values in group A are draws from a distribution $F$, and the $m$ values in group B from a distribution $G$, $N = n+m$ in all. All are independent. $F$ and $G$ can have any shape.",
            undefined,
            String.raw`n = ${n} \quad m = ${m} \quad N = ${N}`,
          ),
          nullHypothesis: block("The two distributions are the same.", String.raw`H_0\colon F = G`),
          extreme: block(
            `We take the $N$ values as given, and ask only which of them went to group A. $T$ is the difference between the group means. A division is at least as extreme if its $T$ is ${closeness}, $t_{\\text{obs}}$.`,
            String.raw`T = \bar{X}-\bar{Y} \quad ${region}`,
            String.raw`t_{\text{obs}} = ${texShort(obs)} \quad ${regionValue}`,
          ),
          calculation: [
            block(
              "Under $H_0$ nothing distinguishes the values in A from those in B, so any $n$ of the $N$ values are equally likely to be the ones in A.",
              String.raw`P_0(\text{one division}) = \frac{1}{\binom{N}{n}}`,
              texChoose(N, n),
            ),
            countingStep(
              "The p-value is the share of divisions that are extreme. We go through all of them, compute $T$ for each, and count.",
              "divisions",
              String.raw`\binom{N}{n}`,
              Math.round(r.pValue * count),
              count,
            ),
          ],
        },
        steps: [
          step(
            "Define a contrast whose extremeness is of interest",
            "A difference of sample means is a useful signed measure of group separation. To obtain an exact unstudentised permutation reference, the null must justify exchangeability of the labels (identical outcome distributions, or an appropriate sharp null under complete randomisation). Equality of means alone is not sufficient.",
            String.raw`T = \bar{X}-\bar{Y}`,
            String.raw`$\bar{x} = ${texNumber(mean(x))}$; $\bar{y} = ${texNumber(mean(y))}$; $t = ${texNumber(obs)}$`,
          ),
          step(
            "Use the exchangeability null to define the sample space",
            "Hold the pooled observed values fixed. Under the null, every choice of $n$ of the $N$ indices to label as group A is equally likely; the remaining $m$ observations are group B. This is the conditional set of possible experiments. It requires no fitted population distribution.",
            String.raw`N = n+m \quad \Omega = \{A \subset \{1,\ldots,N\}\colon |A|=n\} \quad P_0(A \mid \text{pooled}) = \frac{1}{\binom{N}{n}}`,
            `$${texChoose(N, n)}$ assignments`,
          ),
          step(
            "Push the uniform assignment law through the statistic",
            "For each allocation, recompute both group means and their difference. Allocations giving the same contrast are combined. The resulting distribution is the conditional law of $T$ under $H_0$, obtained by counting rather than deriving a continuous pivot.",
            String.raw`T(A) = \frac{\sum_{i \in A} Z_i}{n}-\frac{\sum_{i \notin A} Z_i}{m} \\ m_0(t) = \frac{\#\{A \in \Omega\colon T(A)=t\}}{\binom{N}{n}}`,
            `${pts.length} distinct values in the conditional null`,
          ),
          discreteTailStep(r, {
            variable: "T",
            point: "t",
            centre: "0",
            conditioning: String.raw`\text{pooled values}`,
            assignments: count,
          }),
        ],
      };
    },
  }),
];
