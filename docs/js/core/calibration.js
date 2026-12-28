import { chiSquareDensity, clamp, fDensity, fSurvival, normalDensity, normalSurvival, regularisedGammaQ, studentDensity, studentSurvival, } from "./distributions.js";
import { selectDiscreteTail } from "./exact.js";
import { formatNumber as f } from "./statistics.js";
function symmetricPValue(value, survival, tail) {
    if (tail === "less")
        return clamp(survival(-value));
    if (tail === "greater")
        return clamp(survival(value));
    return clamp(2 * survival(Math.abs(value)));
}
export function normalReference(z, tail) {
    return {
        statistic: z,
        symbol: "z",
        pValue: symmetricPValue(z, normalSurvival, tail),
        distribution: {
            kind: "continuous",
            name: "Standard normal N(0, 1)",
            pdf: normalDensity,
            range: [-4, 4],
            symmetric: true,
            tail,
        },
    };
}
export function studentReference(t, df, tail) {
    return {
        statistic: t,
        symbol: "t",
        pValue: symmetricPValue(t, (x) => studentSurvival(x, df), tail),
        distribution: {
            kind: "continuous",
            name: `Student t · ${f(df)} df`,
            pdf: (x) => studentDensity(x, df),
            range: [-4.5, 4.5],
            symmetric: true,
            tail,
        },
    };
}
export function chiSquareReference(q, df) {
    return {
        statistic: q,
        symbol: "χ²",
        pValue: regularisedGammaQ(df / 2, q / 2),
        distribution: {
            kind: "continuous",
            name: `Chi-square · ${df} df`,
            pdf: (x) => chiSquareDensity(x, df),
            range: [0, Math.max(8, df + 4 * Math.sqrt(2 * df))],
            tail: "greater",
        },
    };
}
export function fReference(q, df1, df2) {
    return {
        statistic: q,
        symbol: "F",
        pValue: fSurvival(q, df1, df2),
        distribution: {
            kind: "continuous",
            name: `F(${f(df1)}, ${f(df2)})`,
            pdf: (x) => fDensity(x, df1, df2),
            range: [0, Math.max(5, 3 + 12 / df2)],
            tail: "greater",
        },
    };
}
export function exactReference(points, observed, tail, centre, name, symbol = "T", ordering = "distance") {
    const selection = selectDiscreteTail(points, observed, tail, centre, ordering);
    return {
        statistic: observed,
        symbol,
        pValue: selection.pValue,
        distribution: { kind: "discrete", name, points: selection.points, tail },
    };
}
/** Upper/lower tails of an asymmetric continuous reference.
 * The two-sided convention doubles the smaller tail, and the cut points
 * locate both equal-probability tails for the plot.
 */
export function asymmetricTails(observed, tail, cdf, survival, initialUpper) {
    const lower = cdf(observed);
    const upper = survival(observed);
    if (tail === "less")
        return { lower, upper, pValue: clamp(lower) };
    if (tail === "greater")
        return { lower, upper, pValue: clamp(upper) };
    const small = Math.min(lower, upper);
    let high = Math.max(observed, initialUpper);
    while (survival(high) > small && high < 1e12)
        high *= 2;
    function bisect(below) {
        let a = 0;
        let b = high;
        for (let i = 0; i < 100; i++) {
            const middle = (a + b) / 2;
            if (below(middle))
                a = middle;
            else
                b = middle;
        }
        return (a + b) / 2;
    }
    return {
        lower,
        upper,
        pValue: clamp(2 * small),
        cuts: [bisect((x) => cdf(x) < small), bisect((x) => survival(x) > small)],
    };
}
