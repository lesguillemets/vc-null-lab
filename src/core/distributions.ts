// Special functions and continuous/discrete reference distributions.
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const logGamma = (z: number): number => {
  const c = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.5073432786869,
    -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  z--;
  let x = 0.9999999999998099;
  for (let i = 0; i < c.length; i++) x += c[i] / (z + i + 1);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
};
const betaContinuedFraction = (a: number, b: number, x: number) => {
  let qab = a + b,
    qap = a + 1,
    qam = a - 1,
    c = 1,
    d = 1 - (qab * x) / qap;
  const tiny = 1e-300;
  const nz = (v: number) => (Math.abs(v) < tiny ? tiny : v);
  d = 1 / nz(d);
  let h = d;
  for (let m = 1; m <= 500; m++) {
    let m2 = 2 * m,
      aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 / nz(1 + aa * d);
    c = nz(1 + aa / c);
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 / nz(1 + aa * d);
    c = nz(1 + aa / c);
    const q = d * c;
    h *= q;
    if (Math.abs(q - 1) < 3e-14) break;
  }
  return h;
};
export const regularisedBeta = (a: number, b: number, x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x),
  );
  return clamp(
    x < (a + 1) / (a + b + 2)
      ? (bt * betaContinuedFraction(a, b, x)) / a
      : 1 - (bt * betaContinuedFraction(b, a, 1 - x)) / b,
  );
};
export const regularisedGammaQ = (a: number, x: number) => {
  if (x <= 0) return 1;
  if (!Number.isFinite(x)) return 0;
  const ex = Math.exp(-x + a * Math.log(x) - logGamma(a));
  if (x < a + 1) {
    let ap = a,
      sum = 1 / a,
      d = sum;
    for (let i = 0; i < 10000; i++) {
      ap++;
      d *= x / ap;
      sum += d;
      if (Math.abs(d) < Math.abs(sum) * 1e-14) break;
    }
    return clamp(1 - sum * ex);
  }
  let b = x + 1 - a,
    c = 1e300,
    d = 1 / b,
    h = d;
  for (let i = 1; i < 10000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return clamp(ex * h);
};
export const regularisedGammaP = (a: number, x: number) => {
  if (x <= 0) return 0;
  if (x >= a + 1) return clamp(1 - regularisedGammaQ(a, x));
  let ap = a,
    term = 1 / a,
    total = term;
  for (let i = 0; i < 10000; i++) {
    ap++;
    term *= x / ap;
    total += term;
    if (Math.abs(term) < Math.abs(total) * 1e-14) break;
  }
  return clamp(total * Math.exp(-x + a * Math.log(x) - logGamma(a)));
};
export const normalSurvival = (x: number) =>
  x >= 0
    ? 0.5 * regularisedGammaQ(0.5, (x * x) / 2)
    : 1 - 0.5 * regularisedGammaQ(0.5, (x * x) / 2);
export const studentSurvival = (x: number, v: number) => {
  const q = 0.5 * regularisedBeta(v / 2, 0.5, v / (v + x * x));
  return x >= 0 ? q : 1 - q;
};
export const fSurvival = (x: number, a: number, b: number) =>
  x <= 0 ? 1 : regularisedBeta(b / 2, a / 2, b / (b + a * x));
export const normalDensity = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
export const studentDensity = (x: number, v: number) =>
  Math.exp(
    logGamma((v + 1) / 2) -
      logGamma(v / 2) -
      0.5 * Math.log(v * Math.PI) -
      ((v + 1) / 2) * Math.log1p((x * x) / v),
  );
export const chiSquareDensity = (x: number, v: number) =>
  x <= 0
    ? 0
    : Math.exp((v / 2 - 1) * Math.log(x) - x / 2 - (v / 2) * Math.log(2) - logGamma(v / 2));
export const fDensity = (x: number, a: number, b: number) =>
  x <= 0
    ? 0
    : Math.exp(
        logGamma((a + b) / 2) -
          logGamma(a / 2) -
          logGamma(b / 2) +
          (a / 2) * Math.log(a / b) +
          (a / 2 - 1) * Math.log(x) -
          ((a + b) / 2) * Math.log1p((a * x) / b),
      );
export const logChoose = (n: number, k: number) =>
  k < 0 || k > n ? -Infinity : logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
export const binomialMass = (n: number, k: number, p: number) =>
  p === 0
    ? k === 0
      ? 1
      : 0
    : p === 1
      ? k === n
        ? 1
        : 0
      : Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log1p(-p));
export const hypergeometricMass = (N: number, K: number, n: number, k: number) =>
  Math.exp(logChoose(K, k) + logChoose(N - K, n - k) - logChoose(N, n));
