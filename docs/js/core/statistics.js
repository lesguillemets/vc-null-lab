/** Descriptive statistics and rank utilities. */
export function sum(values) {
    return values.reduce((acc, value) => acc + value, 0);
}
export function mean(values) {
    return sum(values) / values.length;
}
/** Unbiased sample variance (n − 1 denominator). */
export function variance(values) {
    const centre = mean(values);
    return sum(values.map((value) => (value - centre) ** 2)) / (values.length - 1);
}
/** Average tied ranks, in original observation order. */
export function ranks(values) {
    const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    const result = new Array(values.length);
    for (let i = 0; i < sorted.length;) {
        let j = i + 1;
        while (j < sorted.length && sorted[j].value === sorted[i].value)
            j++;
        for (let k = i; k < j; k++)
            result[sorted[k].index] = (i + 1 + j) / 2;
        i = j;
    }
    return result;
}
export function parseNumberList(text, min = 2, max = 100) {
    if (!text.trim())
        throw new Error("Enter a list of numbers.");
    const values = text
        .trim()
        .split(/[\s,;]+/)
        .map(Number);
    if (values.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e9) ||
        values.length < min ||
        values.length > max) {
        throw new Error(`Enter ${min}–${max} finite numbers (magnitude ≤ 10⁹).`);
    }
    return values;
}
export function check(ok, message) {
    if (!ok)
        throw new Error(message);
}
export function formatNumber(x) {
    if (!Number.isFinite(x))
        return String(x);
    if (x === 0)
        return "0";
    return Math.abs(x) < 0.0001 || Math.abs(x) >= 1e6
        ? x.toExponential(4)
        : Number(x.toPrecision(6)).toString();
}
