import { clamp } from "./distributions.js";
import { sum } from "./statistics.js";
/** Add multiplicities of a distribution indexed by doubled rank sums. */
function increment(counts, rank, count) {
    counts.set(rank, (counts.get(rank) ?? 0) + count);
}
/** Exact distribution of Mann–Whitney U from all fixed-size label assignments. */
export function rankSumDistribution(ranks, n) {
    const counts = Array.from({ length: n + 1 }, () => new Map());
    counts[0].set(0, 1);
    let i = 0;
    for (const rank of ranks) {
        i++;
        for (let j = Math.min(i, n); j > 0; j--) {
            for (const [k, c] of counts[j - 1]) {
                increment(counts[j], k + Math.round(2 * rank), c);
            }
        }
    }
    const total = sum([...counts[n].values()]);
    return [...counts[n]]
        .map(([k, c]) => ({ x: k / 2 - (n * (n + 1)) / 2, p: c / total }))
        .sort((a, b) => a.x - b.x);
}
/** Exact signed-rank reference distribution from equiprobable sign patterns. */
export function signedRankDistribution(ranks) {
    let counts = new Map([[0, 1]]);
    for (const rank of ranks) {
        const next = new Map(counts);
        for (const [k, c] of counts)
            increment(next, k + Math.round(2 * rank), c);
        counts = next;
    }
    return [...counts]
        .map(([k, c]) => ({ x: k / 2, p: c / 2 ** ranks.length }))
        .sort((a, b) => a.x - b.x);
}
export function selectDiscreteTail(points, observed, tail, centre, ordering = "distance") {
    // Allow for roundoff from summing up to 16 observations in a permutation.
    // A wider tolerance can count genuinely different assignments as ties.
    const tolerance = 64 * Number.EPSILON * Math.max(...points.map((point) => Math.abs(point.x)));
    const obs = points.find((point) => Math.abs(point.x - observed) <= tolerance);
    const isTail = (point) => {
        if (tail === "less")
            return point.x <= observed + tolerance;
        if (tail === "greater")
            return point.x >= observed - tolerance;
        if (ordering === "probability") {
            if (!obs)
                throw new Error("Observed statistic is missing from the discrete reference distribution.");
            return point.p <= obs.p * (1 + 1e-9);
        }
        return Math.abs(point.x - centre) >= Math.abs(observed - centre) - tolerance;
    };
    const selected = points.map((point) => ({ ...point, tail: isTail(point) }));
    return {
        pValue: clamp(sum(selected.filter((point) => point.tail).map((point) => point.p))),
        points: selected,
    };
}
