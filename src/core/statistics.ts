/** Descriptive statistics and rank utilities. */
export function sum(values: readonly number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}
/** Identical values return that value exactly: (0.1 + 0.1 + 0.1) / 3 is not 0.1 in binary
 * arithmetic, which would give constant data a tiny, spurious variance.
 */
export function mean(values: readonly number[]): number {
  if (values.length > 0 && values.every((value) => value === values[0])) return values[0];
  return sum(values) / values.length;
}
function decimalPlaces(value: number): number {
  const [digits, exponent = "0"] = String(value).split("e");
  return Math.max(0, (digits.split(".")[1]?.length ?? 0) - Number(exponent));
}
/** a − b for numbers entered as decimals, without binary residue, so that equal
 * decimal differences (0.2 − 0.1 and 0.3 − 0.2) compare as equal.
 */
export function decimalDifference(a: number, b: number): number {
  const places = Math.max(decimalPlaces(a), decimalPlaces(b));
  return places <= 100 ? Number((a - b).toFixed(places)) : a - b;
}
/** Unbiased sample variance (n − 1 denominator). */
export function variance(values: readonly number[]): number {
  const centre = mean(values);
  return sum(values.map((value) => (value - centre) ** 2)) / (values.length - 1);
}
/** Average tied ranks, in original observation order. */
export function ranks(values: readonly number[]): number[] {
  const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const result = new Array<number>(values.length);
  for (let i = 0; i < sorted.length; ) {
    let j = i + 1;
    while (j < sorted.length && sorted[j].value === sorted[i].value) j++;
    for (let k = i; k < j; k++) result[sorted[k].index] = (i + 1 + j) / 2;
    i = j;
  }
  return result;
}
export function parseNumberList(text: string, min = 2, max = 100): number[] {
  if (!text.trim()) throw new Error("Enter a list of numbers.");
  const values = text
    .trim()
    .split(/[\s,;]+/)
    .map(Number);
  if (
    values.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e9) ||
    values.length < min ||
    values.length > max
  ) {
    throw new Error(`Enter ${min}–${max} finite numbers (magnitude ≤ 10⁹).`);
  }
  return values;
}
export function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function formatNumber(x: number): string {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return "0";
  return Math.abs(x) < 0.0001 || Math.abs(x) >= 1e6
    ? x.toExponential(4)
    : Number(x.toPrecision(6)).toString();
}
