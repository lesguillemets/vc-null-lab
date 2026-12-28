/** DOM entry point. All statistics and view construction are independently importable. */
import type { StatisticalTest } from "../core/inputs.js";
import { TAILS, type Tail } from "../core/types.js";
import { getTest } from "../tests/index.js";
import { errorMessage, escapeHtml } from "./html.js";
import { isCoinTest, LabState } from "./state.js";
import { coinComparison, navigation, overview, resultView, testPage } from "./views.js";

function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const value = document.querySelector<T>(selector);
  if (!value) throw new Error(`Missing page element: ${selector}`);
  return value;
}
function isTail(value: string): value is Tail {
  return TAILS.some((tail) => tail === value);
}
const state = new LabState();
const route = (): string => location.hash.slice(1) || "overview";

function renderNavigation(): void {
  element("#nav").innerHTML = navigation(element<HTMLInputElement>("#search").value, route());
}
function update(test: StatisticalTest): void {
  const result = element("#result");
  const summary = element("#summary");
  const calculations = element("#steps");
  const comparison = document.querySelector<HTMLElement>("#coin-compare");
  try {
    const current = state.get(test);
    const view = resultView(test.calculate(current.inputs, current.tail));
    result.innerHTML = view.html;
    // Keep the reader's opened steps open while the numbers change.
    const open = [...summary.querySelectorAll("details")].map((details) => details.open);
    summary.innerHTML = view.summary;
    summary.querySelectorAll("details").forEach((details, i) => {
      details.open = open[i] ?? false;
    });
    calculations.innerHTML = view.steps;
    if (comparison && isCoinTest(test.id)) comparison.innerHTML = coinComparison(test, current);
  } catch (error) {
    result.innerHTML = `<div class="error">${escapeHtml(errorMessage(error))}</div>`;
    summary.innerHTML = "";
    calculations.innerHTML =
      '<p class="subtle">The numerical derivation will appear when the inputs are valid.</p>';
    if (comparison) comparison.innerHTML = "";
  }
  summary.hidden = summary.innerHTML === "";
}
function renderTest(test: StatisticalTest): void {
  element("#main").innerHTML = testPage(test, state.get(test));
  element<HTMLButtonElement>("#reset").addEventListener("click", () => {
    state.reset(test);
    renderTest(test);
  });
  document
    .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-key]")
    .forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.key;
        if (!key) return;
        state.setField(test, key, input.value);
        update(test);
      });
    });
  if (test.tails) {
    const select = element<HTMLSelectElement>("#tail");
    select.addEventListener("change", () => {
      if (!isTail(select.value)) return;
      state.setTail(test, select.value);
      update(test);
    });
  }
  update(test);
  // The walkthrough is optional detail wherever a summary already explains the p-value.
  element<HTMLDetailsElement>("#calc").open = element("#summary").hidden;
}
function render(): void {
  const test = getTest(route());
  if (test) renderTest(test);
  else element("#main").innerHTML = overview();
  renderNavigation();
  element("#sidebar").classList.remove("open");
  element("#menu").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "instant" });
  document.title = `${test?.name ?? "Statistical tests, derived"} — The Null Laboratory`;
}
element("#menu").addEventListener("click", () => {
  const sidebar = element("#sidebar");
  sidebar.classList.toggle("open");
  element("#menu").setAttribute("aria-expanded", String(sidebar.classList.contains("open")));
});
element("#search").addEventListener("input", renderNavigation);
window.addEventListener("hashchange", render);
render();
