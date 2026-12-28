import { formatNumber as f } from "../core/statistics.js";
import type { CalibrationResult, ContinuousReference, DiscreteReference } from "../core/types.js";
import { escapeHtml as esc } from "./html.js";

export interface Plot {
  readonly svg: string;
  readonly note: string;
}
type Point = readonly [number, number];
type Interval = readonly [number, number];
const WIDTH = 580;
const HEIGHT = 252;
const LEFT = 48;
const RIGHT = 15;
const TOP = 14;
const BOTTOM_MARGIN = 34;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM_MARGIN;
const BOTTOM = TOP + PLOT_HEIGHT;

interface Scale {
  readonly xmin: number;
  readonly xmax: number;
  readonly ymax: number;
  readonly x: (value: number) => number;
  readonly y: (value: number) => number;
}
function scale(xmin: number, xmax: number, ymax: number): Scale {
  return {
    xmin,
    xmax,
    ymax,
    x: (value) => LEFT + ((value - xmin) / (xmax - xmin)) * PLOT_WIDTH,
    y: (value) => BOTTOM - (value / ymax) * PLOT_HEIGHT,
  };
}
interface PlotBody {
  readonly svg: string;
  readonly scales: Scale;
  readonly note: string;
}

function discretePlot(reference: DiscreteReference, observed: number): PlotBody {
  const points = reference.points;
  const differences = points
    .slice(1)
    .map((point, i) => point.x - points[i].x)
    .filter((x) => x > 0);
  const spacing = differences.length ? Math.min(...differences) : 1;
  let xmin = points[0].x - spacing / 2;
  let xmax = points[points.length - 1].x + spacing / 2;
  if (xmax <= xmin) {
    xmin = observed - 0.5;
    xmax = observed + 0.5;
  }
  const ymax = Math.max(...points.map((point) => point.p)) * 1.13 || 1;
  const scales = scale(xmin, xmax, ymax);
  const { x, y } = scales;
  const bar = Math.max(0.6, Math.min(32, (spacing / (xmax - xmin)) * PLOT_WIDTH * 0.86));
  const svg = points
    .map(
      (point) =>
        `<rect x="${x(point.x) - bar / 2}" y="${y(point.p)}" width="${bar}" height="${Math.max(0, BOTTOM - y(point.p))}" fill="${point.tail ? "#c85039" : "#86ae9d"}"/>`,
    )
    .join("");
  let note =
    "Exact conditional or model-based null probability masses. The highlighted masses add up to the reported p-value.";
  if (points.length > 1000) note += " Closely spaced masses may visually overlap.";
  return { svg, scales, note };
}

function continuousRange(reference: ContinuousReference, observed: number): Interval {
  const [xmin, xmax] = reference.range;
  if (reference.symmetric) {
    const extent = Math.min(12, Math.max(xmax, Math.abs(observed) * 1.12));
    return [-extent, extent];
  }
  return [
    xmin,
    Math.min(
      Math.max(xmax, observed * 1.12, (reference.cuts?.[1] || 0) * 1.06),
      Math.max(xmax * 4, 20),
    ),
  ];
}

function tailIntervals(
  ref: ContinuousReference,
  observed: number,
  xmin: number,
  xmax: number,
): Interval[] {
  if (ref.tail === "less") return [[xmin, observed]];
  if (ref.tail === "greater") return [[observed, xmax]];
  if (ref.cuts)
    return [
      [xmin, ref.cuts[0]],
      [ref.cuts[1], xmax],
    ];
  return [
    [xmin, -Math.abs(observed)],
    [Math.abs(observed), xmax],
  ];
}

function continuousPlot(reference: ContinuousReference, observed: number): PlotBody {
  const [xmin, xmax] = continuousRange(reference, observed);
  const span = xmax - xmin;
  const density = (x: number): number => {
    // Avoid evaluating singular density expressions exactly at zero.
    const value = reference.pdf(x === 0 ? x + span / 2000 : x);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };
  function sample(a: number, b: number, count: number): Point[] {
    return Array.from({ length: count }, (_, i) => {
      const x = a + ((b - a) * i) / (count - 1);
      return [x, density(x)];
    });
  }
  const curve = sample(xmin, xmax, 401);
  // Such a spike would flatten the rest of the curve, so cut it off (e.g. chi-square with 1 df).
  const unbounded =
    !reference.symmetric && density(xmin + span * 1e-9) > 10 * density(xmin + span / 2000);
  const ymax = unbounded
    ? density(xmin + span / 10)
    : Math.max(...curve.map((point) => point[1])) * 1.12 || 1;
  const scales = scale(xmin, xmax, ymax);
  const { x } = scales;
  const y = (value: number) => scales.y(Math.min(value, ymax));
  function closedPath(a: number, b: number): string {
    a = Math.max(xmin, a);
    b = Math.min(xmax, b);
    if (!(b > a)) return "";
    const count = Math.max(2, Math.ceil((400 * (b - a)) / span) + 1);
    const path = sample(a, b, count)
      .map(([u, v]) => `L ${x(u)} ${y(v)}`)
      .join(" ");
    return `M ${x(a)} ${BOTTOM} ${path} L ${x(b)} ${BOTTOM} Z`;
  }
  const shaded = tailIntervals(reference, observed, xmin, xmax)
    .filter(([a, b]) => b > a)
    .map(([a, b]) => `<path d="${closedPath(a, b)}" fill="#c85039" fill-opacity=".8"/>`)
    .join("");
  const outline = curve
    .filter((point) => point[1] <= ymax)
    .map(([u, v], i) => `${i ? "L" : "M"} ${x(u)} ${y(v)}`)
    .join(" ");
  const svg = `<path d="${closedPath(xmin, xmax)}" fill="#d9e9e0"/>${shaded}<path d="${outline}" stroke="#397c6d" stroke-width="1.5" fill="none"/>`;
  let note =
    "Shading shows the selected tail area(s) over the plotted range; the p-value uses the full reference distribution.";
  if (unbounded) note += " The curve rises without limit towards 0 and is cut off at the top.";
  if (reference.cuts && reference.tail === "two") {
    note += ` Equal-tailed cut points: ${f(reference.cuts[0])} and ${f(reference.cuts[1])}.`;
  }
  if (observed < xmin || observed > xmax)
    note += " Observed statistic lies beyond the plotted axis.";
  return { svg, scales, note };
}

function niceTick(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const r = value / 10 ** exponent;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * 10 ** exponent;
}

function axes({ xmin, xmax, ymax, x, y }: Scale): string {
  let svg = `<line x1="${LEFT}" y1="${BOTTOM}" x2="${WIDTH - RIGHT}" y2="${BOTTOM}" class="axis"/><line x1="${LEFT}" y1="${TOP}" x2="${LEFT}" y2="${BOTTOM}" class="axis"/>`;
  for (let i = 0; i <= 2; i++) {
    const v = (ymax * i) / 2;
    svg += `<line x1="${LEFT - 4}" x2="${LEFT}" y1="${y(v)}" y2="${y(v)}" class="tick"/><text x="${LEFT - 7}" y="${y(v) + 4}" text-anchor="end">${esc(v === 0 ? "0" : Number(v.toPrecision(2)))}</text>`;
  }
  const tick = niceTick((xmax - xmin) / 6);
  const start = Math.ceil(xmin / tick);
  for (let i = start; i <= Math.floor(xmax / tick) && i - start < 12; i++) {
    const v = Number((i * tick).toPrecision(8));
    svg += `<line x1="${x(v)}" x2="${x(v)}" y1="${BOTTOM}" y2="${BOTTOM + 5}" class="tick"/><text x="${x(v)}" y="${BOTTOM + 19}" text-anchor="middle">${esc(f(v))}</text>`;
  }
  return svg;
}

function marker({ xmin, xmax, x }: Scale, observed: number, symbol: string): string {
  const px = x(Math.min(xmax, Math.max(xmin, observed)));
  const tx = Math.min(WIDTH - RIGHT - 40, Math.max(LEFT + 40, px));
  return `<line x1="${px}" x2="${px}" y1="${TOP}" y2="${BOTTOM}" stroke="#173e35" stroke-width="2" stroke-dasharray="4 3"/><text x="${tx}" y="${TOP - 3}" text-anchor="middle" style="fill:#173e35;font-weight:700">${esc(symbol)} = ${esc(f(observed))}</text>`;
}

export function plot(result: CalibrationResult): Plot {
  const distribution = result.distribution;
  const body =
    distribution.kind === "discrete"
      ? discretePlot(distribution, result.statistic)
      : continuousPlot(distribution, result.statistic);
  const label = `${distribution.name}, observed ${result.symbol} = ${f(result.statistic)}, highlighted p-value ${f(result.pValue)}`;
  return {
    svg: `<svg class="plot" role="img" aria-label="${esc(label)}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${body.svg}${axes(body.scales)}${marker(body.scales, result.statistic, result.symbol)}</svg>`,
    note: body.note,
  };
}
