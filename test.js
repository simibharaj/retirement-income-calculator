const { project, validateInputs } = require("./calculator.js");
const assert = require("assert");
// floor 0, huge cap: annuity never loses a year
let r = project({ principal: 100000, monthly: 0, years: 10, cap: 1, floor: 0, payoutRate: 0.05 });
assert(r.annuity >= 100000, "floor should prevent losses");
// cap limits gains
r = project({ principal: 100000, monthly: 0, years: 1, cap: 0.05, floor: 0, payoutRate: 0.05, returns: [0.2] });
assert.strictEqual(Math.round(r.annuity), 105000);
assert.strictEqual(Math.round(r.market), 120000);
// loss year with floor 0 -> flat; market falls
r = project({ principal: 100000, monthly: 0, years: 1, cap: 0.1, floor: 0, payoutRate: 0.05, returns: [-0.12] });
assert.strictEqual(Math.round(r.annuity), 100000);
assert.strictEqual(Math.round(r.market), 88000);
// A simple return below -100% is treated as a total loss, never negative wealth.
r = project({ principal: 100000, monthly: 0, years: 1, cap: 0.1, floor: 0, payoutRate: 0.05, returns: [-1.2] });
assert.strictEqual(r.schedule[0].indexReturn, -1);
assert.strictEqual(r.market, 0);
assert.strictEqual(r.annuity, 100000);

// contributions counted
r = project({ principal: 0, monthly: 100, years: 2, cap: 1, floor: 0, payoutRate: 0.05, returns: [0] });
assert.strictEqual(r.deposited, 2400);
assert.strictEqual(Math.round(r.annualIncome), 120);
// invalid engine inputs fail loudly instead of producing NaN or a partial year
const base = { principal: 1000, monthly: 0, cap: 0.1, floor: 0, payoutRate: 0.05 };
assert.throws(() => project({ ...base, years: 2, returns: [] }), /non-empty array/);
assert.throws(() => project({ ...base, years: 1, returns: [NaN] }), /finite numbers/);
assert.throws(() => project({ ...base, years: 2.5 }), /whole number of years/);
assert.throws(() => project({ ...base, years: -1 }), /whole number of years/);
assert.strictEqual(project({ ...base, years: 0 }).annuity, 1000);
// Direct library calls reject invalid scalar inputs instead of silently producing misleading projections.
for (const field of ["principal", "monthly", "cap", "floor", "payoutRate"]) {
  assert.throws(() => project({ ...base, years: 1, [field]: NaN }), new RegExp(`${field} must be a finite number`));
}
assert.throws(() => project({ ...base, years: 1, principal: "1000" }), /principal must be a finite number/);
assert.throws(() => project({ ...base, years: 1, principal: -1 }), /principal must be non-negative/);
assert.throws(() => project({ ...base, years: 1, monthly: -1 }), /monthly must be non-negative/);
assert.throws(() => project({ ...base, years: 1, floor: 0.2, cap: 0.1 }), /floor cannot be higher than cap/);
assert.throws(() => project({ ...base, years: 1, floor: -1.1 }), /cannot be below -100%/);

// year-by-year schedule shows where the cap and floor changed the outcome
const sched = project({ ...base, principal: 100000, years: 3, returns: [0.2, -0.1, 0.05] }).schedule;
assert.strictEqual(sched.length, 3);
assert.deepStrictEqual(sched.map((row) => row.year), [1, 2, 3]);
assert.deepStrictEqual(sched.map((row) => row.creditedRate), [0.1, 0, 0.05]);
assert.strictEqual(Math.round(sched[0].annuity), 110000);
assert.strictEqual(Math.round(sched[1].market), 108000);
const final = project({ ...base, principal: 100000, years: 3, returns: [0.2, -0.1, 0.05] });
assert.strictEqual(sched[2].annuity, final.annuity);
assert.strictEqual(sched[2].market, final.market);
assert.deepStrictEqual(project({ ...base, years: 0 }).schedule, []);
const inputConstraints = [
  { key: "principal", label: "Starting balance", min: 10000, unit: "currency" },
  { key: "monthly", label: "Monthly contribution", min: 0, unit: "currency" },
  { key: "years", label: "Years until income starts", min: 5, max: 30 },
  { key: "cap", label: "Annual cap", min: 2, max: 20, unit: "percent" },
  { key: "floor", label: "Annual floor", min: 0, max: 5, unit: "percent" },
  { key: "payoutRate", label: "Assumed payout rate", min: 3, max: 8, unit: "percent" },
];
const validInputs = { principal: 250000, monthly: 500, years: 15, cap: 9.5, floor: 0, payoutRate: 5.5 };
assert.deepStrictEqual(validateInputs(validInputs, inputConstraints), []);
assert.deepStrictEqual(validateInputs({ ...validInputs, principal: 0 }, inputConstraints), [
  "Starting balance must be at least $10,000.",
]);
assert.deepStrictEqual(validateInputs({ ...validInputs, monthly: -50 }, inputConstraints), [
  "Monthly contribution must be at least $0.",
]);
assert.deepStrictEqual(validateInputs({ ...validInputs, principal: NaN }, inputConstraints), [
  "Starting balance must be a valid number.",
]);
assert.deepStrictEqual(validateInputs({ ...validInputs, payoutRate: 9 }, inputConstraints), [
  "Assumed payout rate must be no more than 8%.",
]);
assert.deepStrictEqual(validateInputs({ ...validInputs, cap: 2, floor: 5 }, inputConstraints), [
  "Annual floor cannot be higher than the annual cap.",
]);
const fs = require("fs");
const css = fs.readFileSync("style.css", "utf8");
const mutedColor = css.match(/--text-muted:\s*(#[0-9a-f]{6})/i)?.[1];
assert(mutedColor, "style.css should define the muted text color");
function relativeLuminance(hex) {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
for (const cardBackground of ["#f1f5f9", "#eff6ff"]) {
  assert(
    contrastRatio(mutedColor, cardBackground) >= 4.5,
    `muted text must reach 4.5:1 contrast on ${cardBackground}`
  );
}
const html = fs.readFileSync("index.html", "utf8");
assert.match(html, /<main\b/, "the calculator should expose a main landmark");
const calculatorScript = html.match(/<script src="([^"]*calculator\.js[^"]*)"/);
assert(calculatorScript && /[?&]v=\d{4}-\d{2}-\d{2}/.test(calculatorScript[1]), "the calculator script URL should be versioned to avoid stale Pages assets");
assert.match(html, /<h1\b/, "the page should have a primary heading");
assert.match(html, /<form id="assumptionsForm" class="calc-inputs" aria-label="Illustration assumptions" novalidate>/);
assert.match(html, /<button id="recalculateBtn" class="primary-btn" type="submit">Update illustration<\/button>/);
assert.match(html, /<section class="calc-results" aria-label="Illustration results">/);
assert.match(html, /id="resultsAnnouncement" class="sr-only" role="status" aria-live="polite" aria-atomic="true"/);
assert.match(html, /id="inputError" role="alert"/, "validation errors should remain announced");
for (const id of ["initialPrincipal", "monthlyContribution", "years", "capRate", "floorRate", "annualWithdrawalRate"]) {
  assert.match(html, new RegExp(`id="${id}Error" class="field-error" hidden`), `${id} should have an inline error target`);
}

function mockElement(value = "", min = "", max = "") {
  const element = { value, min, max, textContent: "", hidden: false, handlers: {}, attributes: {} };
  Object.defineProperty(element, "valueAsNumber", {
    get() { return this.value === "" ? NaN : Number(this.value); },
  });
  element.addEventListener = (type, handler) => { element.handlers[type] = handler; };
  element.setAttribute = (name, value) => { element.attributes[name] = value; };
  element.removeAttribute = (name) => { delete element.attributes[name]; };
  element.getAttribute = (name) => element.attributes[name] ?? null;
  return element;
}
const elements = {
  initialPrincipal: mockElement("250000", "10000"),
  monthlyContribution: mockElement("500", "0"),
  years: mockElement("15", "5", "30"),
  capRate: mockElement("9.5", "2", "20"),
  floorRate: mockElement("0", "0", "5"),
  annualWithdrawalRate: mockElement("5.5", "3", "8"),
  initialPrincipalError: mockElement(),
  monthlyContributionError: mockElement(),
  yearsError: mockElement(),
  capRateError: mockElement(),
  floorRateError: mockElement(),
  annualWithdrawalRateError: mockElement(),
  yearsVal: mockElement(),
  inputError: mockElement(),
  resultsAnnouncement: mockElement(),
  fiaTotal: mockElement(),
  marketTotal: mockElement(),
  guaranteedAnnualIncome: mockElement(),
  guaranteedMonthlyIncome: mockElement(),
  totalContributions: mockElement(),
  assumptionsForm: mockElement(),
};
global.document = { getElementById: (id) => elements[id] };
delete require.cache[require.resolve("./calculator.js")];
require("./calculator.js");
assert.strictEqual(elements.resultsAnnouncement.textContent, "", "initial render should not announce results");
elements.initialPrincipal.value = "260000";
elements.initialPrincipal.handlers.input();
assert.strictEqual(elements.resultsAnnouncement.textContent, "", "typing should not flood the live region");
let submissionPrevented = false;
elements.assumptionsForm.handlers.submit({ preventDefault() { submissionPrevented = true; } });
assert(submissionPrevented, "submitting the assumptions should not reload the page");
const announcement = elements.resultsAnnouncement.textContent;
assert(announcement.startsWith("Illustration updated."));
for (const id of ["fiaTotal", "marketTotal", "guaranteedAnnualIncome", "guaranteedMonthlyIncome", "totalContributions"]) {
  const visibleValue = elements[id].textContent.replace(/[()]/g, "").replace(/\s*\/ mo$/, "");
  assert(announcement.includes(visibleValue), `announcement should include ${id}`);
}
elements.initialPrincipal.value = "0";
elements.initialPrincipal.handlers.input();
assert.strictEqual(elements.inputError.hidden, true, "the assertive form summary should stay hidden while editing");
assert.match(elements.inputError.textContent, /Starting balance must be at least/);
assert.strictEqual(elements.initialPrincipal.getAttribute("aria-invalid"), "true");
assert.strictEqual(elements.initialPrincipal.getAttribute("aria-describedby"), "initialPrincipalError");
assert.match(elements.initialPrincipalError.textContent, /Starting balance must be at least/);
assert.strictEqual(elements.initialPrincipalError.hidden, false);
assert.strictEqual(elements.resultsAnnouncement.textContent, "", "invalid results should not leave a stale announcement");
let invalidSubmissionPrevented = false;
elements.assumptionsForm.handlers.submit({ preventDefault() { invalidSubmissionPrevented = true; } });
assert(invalidSubmissionPrevented, "invalid submission should not reload the page");
assert.strictEqual(elements.inputError.hidden, false, "submitting invalid assumptions should expose the alert summary");
assert.match(elements.inputError.textContent, /Starting balance must be at least/);

for (const { id, invalid, valid, message } of [
  { id: "monthlyContribution", invalid: "-50", valid: "500", message: /Monthly contribution must be at least/ },
  { id: "years", invalid: "31", valid: "15", message: /Years until income starts must be no more than/ },
  { id: "capRate", invalid: "1", valid: "9.5", message: /Annual cap must be at least/ },
  { id: "floorRate", invalid: "6", valid: "0", message: /Annual floor must be no more than/ },
  { id: "annualWithdrawalRate", invalid: "9", valid: "5.5", message: /Assumed payout rate must be no more than/ },
]) {
  const input = elements[id];
  input.value = invalid;
  input.handlers.input();
  assert.strictEqual(elements.inputError.hidden, true, "editing should hide the assertive form summary");
  assert.strictEqual(input.getAttribute("aria-invalid"), "true", `${id} should be marked invalid`);
  assert.strictEqual(input.getAttribute("aria-describedby"), `${id}Error`);
  assert.match(elements[`${id}Error`].textContent, message);
  assert.strictEqual(elements[`${id}Error`].hidden, false);
  input.value = valid;
  input.handlers.input();
  assert.strictEqual(input.getAttribute("aria-invalid"), null, `${id} invalid state should clear`);
  assert.strictEqual(elements[`${id}Error`].hidden, true);
}

// A cap/floor conflict belongs to the floor control, and clears when corrected.
elements.capRate.value = "2";
elements.floorRate.value = "5";
elements.floorRate.handlers.input();
assert.strictEqual(elements.floorRate.getAttribute("aria-invalid"), "true");
assert.strictEqual(elements.floorRate.getAttribute("aria-describedby"), "floorRateError");
assert.match(elements.floorRateError.textContent, /floor cannot be higher than the annual cap/);
assert.strictEqual(elements.capRate.getAttribute("aria-invalid"), null);
elements.capRate.value = "9.5";
elements.capRate.handlers.input();
assert.strictEqual(elements.floorRate.getAttribute("aria-invalid"), null);
assert.strictEqual(elements.floorRate.getAttribute("aria-describedby"), null);
assert.strictEqual(elements.floorRateError.hidden, true);

elements.initialPrincipal.value = "260000";
elements.initialPrincipal.handlers.input();
assert.strictEqual(elements.initialPrincipal.getAttribute("aria-invalid"), null);
assert.strictEqual(elements.initialPrincipal.getAttribute("aria-describedby"), null);
assert.strictEqual(elements.initialPrincipalError.hidden, true);
delete global.document;
delete require.cache[require.resolve("./calculator.js")];
console.log("all tests passed");
