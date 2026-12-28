/** A small, strict TeX-subset to MathML converter for authored formulas.
 * Unknown commands and stray characters throw, so mistakes surface in the tests.
 */
import { escapeHtml } from "./html.js";

type Kind = "ord" | "op" | "open" | "close" | "func";
interface Atom {
  readonly html: string;
  readonly kind: Kind;
  /** Place scripts above and below instead of beside the base. */
  readonly limits?: boolean;
}

const LETTERS: Readonly<Record<string, string>> = {
  alpha: "α",
  beta: "β",
  delta: "δ",
  epsilon: "ε",
  mu: "μ",
  nu: "ν",
  pi: "π",
  theta: "θ",
  rho: "ρ",
  sigma: "σ",
  varphi: "φ",
  chi: "χ",
  ell: "ℓ",
  Gamma: "Γ",
  Delta: "Δ",
  Lambda: "Λ",
  Phi: "Φ",
  Omega: "Ω",
  infty: "∞",
  partial: "∂",
  ldots: "…",
};
const OPERATORS: Readonly<Record<string, string>> = {
  le: "≤",
  ge: "≥",
  ne: "≠",
  sim: "∼",
  approx: "≈",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  times: "×",
  perp: "⊥",
  Rightarrow: "⇒",
  Leftrightarrow: "⇔",
};
const FUNCTIONS = new Set(["log", "exp", "min", "max"]);
const ACCENTS: Readonly<Record<string, string>> = { hat: "ˆ", bar: "¯", tilde: "˜" };
const OPENING = "([{";
const CLOSING = ")]}";

function mo(text: string, attributes = ""): string {
  return `<mo${attributes}>${escapeHtml(text)}</mo>`;
}
const TIGHT = ' lspace="0" rspace="0"';
const fence = (text: string, stretchy: boolean): string =>
  mo(text, `${TIGHT} stretchy="${stretchy}"`);
const row = (html: string): string => `<mrow>${html}</mrow>`;

class Parser {
  private position = 0;
  constructor(private readonly source: string) {}

  parse(): string {
    const html = this.row();
    if (this.position < this.source.length) this.fail("Unexpected closing delimiter");
    return html;
  }
  private fail(message: string): never {
    throw new Error(`${message} at ${this.position} in formula: ${this.source}`);
  }
  private skipSpace(): void {
    while (this.source[this.position] === " ") this.position++;
  }
  private take(pattern: RegExp): string | undefined {
    const match = pattern.exec(this.source.slice(this.position));
    if (!match) return undefined;
    this.position += match[0].length;
    return match[0];
  }
  private rawGroup(): string {
    const group = this.take(/^\{[^{}]*\}/);
    if (group === undefined) this.fail("Expected a text group");
    return group.slice(1, -1);
  }
  /** Parse to the end of the input, a closing brace or \right. */
  private row(): string {
    let html = "";
    let previous: Kind | undefined;
    for (;;) {
      this.skipSpace();
      const rest = this.source.slice(this.position);
      if (rest === "" || rest.startsWith("}") || rest.startsWith("\\right")) {
        if (!/^\\right[A-Za-z]/.test(rest)) return html;
      }
      const atom = this.scripts(this.atom(previous));
      html += atom.html;
      if (atom.kind === "func") {
        this.skipSpace();
        if (!/^(?:[([]|\\\{|$)/.test(this.source.slice(this.position))) {
          html += '<mspace width="0.17em"></mspace>';
        }
      }
      previous = atom.kind;
    }
  }
  /** A braced group or a single atom, always one MathML element. */
  private argument(): string {
    this.skipSpace();
    if (this.source[this.position] !== "{") return this.atom(undefined).html;
    this.position++;
    const html = this.row();
    if (this.source[this.position] !== "}") this.fail("Unclosed group");
    this.position++;
    return row(html);
  }
  private scripts(base: Atom): Atom {
    let sub: string | undefined;
    let sup: string | undefined;
    for (;;) {
      this.skipSpace();
      const mark = this.source[this.position];
      if (mark !== "_" && mark !== "^") break;
      this.position++;
      if ((mark === "_" ? sub : sup) !== undefined) this.fail("Repeated script");
      if (mark === "_") sub = this.argument();
      else sup = this.argument();
    }
    if (sub === undefined && sup === undefined) return base;
    const [both, under, over] = base.limits
      ? ["munderover", "munder", "mover"]
      : ["msubsup", "msub", "msup"];
    const tag = sub === undefined ? over : sup === undefined ? under : both;
    return { ...base, html: `<${tag}>${base.html}${sub ?? ""}${sup ?? ""}</${tag}>` };
  }
  private atom(previous: Kind | undefined): Atom {
    const number = this.take(/^\d+(?:\.\d+)?/);
    if (number) return { html: `<mn>${number}</mn>`, kind: "ord" };
    const letter = this.take(/^[A-Za-z]/);
    if (letter) return { html: `<mi>${letter}</mi>`, kind: "ord" };
    const command = this.take(/^\\(?:[A-Za-z]+|[{}#,])/);
    if (command) return this.command(command.slice(1));

    const character = this.source[this.position];
    this.position++;
    const startsTerm = previous === undefined || previous === "open" || previous === "op";
    switch (character) {
      case "(":
      case "[":
        return { html: fence(character, false), kind: "open" };
      case ")":
      case "]":
        return { html: fence(character, false), kind: "close" };
      case "|":
        return { html: fence("|", false), kind: startsTerm ? "open" : "close" };
      case "-":
        return { html: mo("−", startsTerm ? ` form="prefix"${TIGHT}` : ""), kind: "op" };
      case "+":
        return { html: mo("+", startsTerm ? ` form="prefix"${TIGHT}` : ""), kind: "op" };
      case "=":
      case "<":
      case ">":
        return { html: mo(character), kind: "op" };
      case "*":
        return { html: "<mi>∗</mi>", kind: "ord" };
      case "/":
        return { html: mo("/", TIGHT), kind: "op" };
      case "!":
        return { html: mo("!", TIGHT), kind: "close" };
      case ",":
        return { html: mo(",", ' lspace="0" rspace="0.2em"'), kind: "op" };
      default:
        this.position--;
        return this.fail(`Unsupported character "${character}"`);
    }
  }
  private command(name: string): Atom {
    if (Object.hasOwn(LETTERS, name)) return { html: `<mi>${LETTERS[name]}</mi>`, kind: "ord" };
    if (Object.hasOwn(OPERATORS, name)) return { html: mo(OPERATORS[name]), kind: "op" };
    if (Object.hasOwn(ACCENTS, name)) {
      // Without accent="true": several math fonts otherwise draw the mark onto the letter.
      const mark = mo(ACCENTS[name], ' stretchy="false"');
      return { html: `<mover>${this.argument()}${mark}</mover>`, kind: "ord" };
    }
    if (FUNCTIONS.has(name)) {
      return { html: `<mi>${name}</mi>`, kind: "func", limits: name === "max" || name === "min" };
    }
    switch (name) {
      case "{":
        return { html: fence("{", false), kind: "open" };
      case "}":
        return { html: fence("}", false), kind: "close" };
      case "#":
        return { html: mo("#", TIGHT), kind: "op" };
      case ",":
        return { html: '<mspace width="0.17em"></mspace>', kind: "ord" };
      case "colon":
        return { html: mo(":", ' lspace="0" rspace="0.3em"'), kind: "op" };
      case "mid":
        return { html: mo("|", ' lspace="0.28em" rspace="0.28em" stretchy="false"'), kind: "op" };
      case "sum":
        return { html: mo("∑"), kind: "op", limits: true };
      case "prod":
        return { html: mo("∏"), kind: "op", limits: true };
      case "int":
        return { html: mo("∫"), kind: "op" };
      case "frac":
        return { html: `<mfrac>${this.argument()}${this.argument()}</mfrac>`, kind: "ord" };
      case "binom":
        return {
          html: row(
            fence("(", true) +
              `<mfrac linethickness="0">${this.argument()}${this.argument()}</mfrac>` +
              fence(")", true),
          ),
          kind: "close",
        };
      case "sqrt":
        return { html: `<msqrt>${this.argument()}</msqrt>`, kind: "ord" };
      case "xrightarrow":
        return { html: `<mover>${mo("→")}${this.argument()}</mover>`, kind: "op" };
      case "mathrm":
        return {
          html: `<mi mathvariant="normal">${escapeHtml(this.rawGroup())}</mi>`,
          kind: "ord",
        };
      case "text": {
        const text = this.rawGroup().replace(/^ | $/g, "\u00a0");
        return { html: `<mtext>${escapeHtml(text)}</mtext>`, kind: "ord" };
      }
      case "left":
        return this.fenced();
      default:
        return this.fail(`Unknown command \\${name}`);
    }
  }
  private delimiter(allowed: string): string {
    const text = this.take(/^(?:\\[{}]|[()[\]|])/)?.replace("\\", "");
    if (!text || !`${allowed}|`.includes(text)) return this.fail("Expected a delimiter");
    return text;
  }
  /** \left…\right: delimiters that grow with their contents. */
  private fenced(): Atom {
    const open = this.delimiter(OPENING);
    const body = this.row();
    if (this.take(/^\\right/) === undefined) this.fail("Missing \\right");
    const close = this.delimiter(CLOSING);
    return { html: row(fence(open, true) + body + fence(close, true)), kind: "close" };
  }
}

/** Inline formula, for tables and running text. */
export function inlineMath(tex: string): string {
  return `<math>${new Parser(tex).parse()}</math>`;
}
/** Displayed formula: `\\` starts a new line and `\quad` marks where a narrow screen may wrap. */
export function displayMath(tex: string): string {
  return tex
    .split("\\\\")
    .map((line) => {
      const parts = line
        .split(/\\quad(?![A-Za-z])/)
        .map((part) => `<math displaystyle="true">${new Parser(part.trim()).parse()}</math>`);
      return `<div class="math-line">${parts.join("")}</div>`;
    })
    .join("");
}
/** Trusted authored prose containing `$…$` inline formulas.
 * Adjacent brackets and punctuation stay on the same line as their formula.
 */
export function proseMath(text: string): string {
  return text.replace(
    /([(“]*)\$([^$]*)\$([.,;:?!)”]*)/g,
    (_, before: string, tex: string, after: string) => {
      const math = inlineMath(tex);
      return before || after ? `<span class="nowrap">${before}${math}${after}</span>` : math;
    },
  );
}
