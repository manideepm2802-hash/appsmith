#!/usr/bin/env node
/**
 * Zero-install exhaustive AC runner for DatePickerWidget2 range validation.
 * Mirrors validations.ts algorithm. Scenario count is requirement-derived (no cap).
 */
const assert = require("assert");
const path = require("path");
const fs = require("fs");

let moment;
try {
  moment = require("moment");
} catch {
  try {
    moment = require(path.resolve(
      __dirname,
      "../../../../../../../Downloads/agnago/node_modules/moment",
    ));
  } catch {
    moment = require("C:/Users/manid/Downloads/agnago/node_modules/moment");
  }
}

const FORMATS = [
  "YYYY-MM-DDTHH:mm:ss.sssZ",
  "LLL",
  "LL",
  "YYYY-MM-DD HH:mm",
  "YYYY-MM-DDTHH:mm:ss",
  "YYYY-MM-DD hh:mm:ss A",
  "DD/MM/YYYY HH:mm",
  "D MMMM, YYYY",
  "H:mm A D MMMM, YYYY",
  "YYYY-MM-DD",
  "MM-DD-YYYY",
  "DD-MM-YYYY",
  "MM/DD/YYYY",
  "DD/MM/YYYY",
  "DD/MM/YY",
  "MM/DD/YY",
];
const PRECISIONS = ["None", "minute", "second", "millisecond"];

function parseDateValue(value, dateFormat) {
  if (value == null || value === "") return null;
  if (moment.isMoment(value)) return value.isValid() ? value.clone() : null;
  if (value instanceof Date) {
    const m = moment(value);
    return m.isValid() ? m : null;
  }
  if (typeof value === "string") {
    if (dateFormat) {
      const strict = moment(value, dateFormat, true);
      if (strict.isValid()) return strict;
      const lax = moment(value, dateFormat, false);
      if (lax.isValid()) return lax;
    }
    const iso = moment(value, moment.ISO_8601, true);
    if (iso.isValid()) return iso;
    return null;
  }
  return null;
}

function resolveGranularity(timePrecision, dateFormat) {
  switch (String(timePrecision || "")) {
    case "None":
      return "day";
    case "minute":
    case "second":
    case "millisecond":
      return timePrecision;
    default:
      return /[HhmsS]/.test(dateFormat || "") ? undefined : "day";
  }
}

function isDateWithinRange(date, minDate, maxDate, options) {
  options = options || {};
  if (date == null || date === "") return true;
  const selected = parseDateValue(date, options.dateFormat);
  if (!selected) return false;
  const granularity = resolveGranularity(options.timePrecision, options.dateFormat);
  const minRaw =
    minDate != null && minDate !== "" ? parseDateValue(minDate, options.dateFormat) : null;
  const maxRaw =
    maxDate != null && maxDate !== "" ? parseDateValue(maxDate, options.dateFormat) : null;
  const effectiveMin = minRaw && minRaw.isValid() ? minRaw : null;
  const effectiveMax = maxRaw && maxRaw.isValid() ? maxRaw : null;
  if (effectiveMin && effectiveMax) {
    if (granularity) return selected.isBetween(effectiveMin, effectiveMax, granularity, "[]");
    return selected.isSameOrAfter(effectiveMin) && selected.isSameOrBefore(effectiveMax);
  }
  if (effectiveMin) return selected.isSameOrAfter(effectiveMin, granularity);
  if (effectiveMax) return selected.isSameOrBefore(effectiveMax, granularity);
  return true;
}

function buildScenarios() {
  const out = [];
  let n = 0;
  const push = (s) => {
    n += 1;
    out.push(Object.assign({ id: "DP-EXH-" + String(n).padStart(5, "0") }, s));
  };
  const baseDay = moment("2024-06-15T12:00:00.000Z");

  for (const fmt of FORMATS) {
    const formatHasTime = /[HhmsS]/.test(fmt);
    for (const tp of PRECISIONS) {
      const minM = baseDay.clone().subtract(5, "days").hour(8).minute(0).second(0).millisecond(0);
      const maxM = baseDay.clone().add(5, "days").hour(18).minute(0).second(0).millisecond(0);
      const midM = baseDay.clone();
      // Day-only formats cannot express minute offsets — use day steps or expectations become false positives.
      const unit = !formatHasTime || tp === "None" ? "day" : "minute";
      const beforeMin = minM.clone().subtract(1, unit);
      const afterMax = maxM.clone().add(1, unit);
      const min = minM.format(fmt);
      const max = maxM.format(fmt);
      const mid = midM.format(fmt);
      const below = beforeMin.format(fmt);
      const above = afterMax.format(fmt);
      const atMin = minM.format(fmt);
      const atMax = maxM.format(fmt);

      push({ criterion: "AC-min-inclusive", dateFormat: fmt, timePrecision: tp, selected: atMin, min, max, expect: true });
      push({ criterion: "AC-max-inclusive", dateFormat: fmt, timePrecision: tp, selected: atMax, min, max, expect: true });
      push({ criterion: "AC-mid-accepted", dateFormat: fmt, timePrecision: tp, selected: mid, min, max, expect: true });
      push({ criterion: "AC-below-min-rejected", dateFormat: fmt, timePrecision: tp, selected: below, min, max, expect: false });
      push({ criterion: "AC-above-max-rejected", dateFormat: fmt, timePrecision: tp, selected: above, min, max, expect: false });
      push({ criterion: "AC-only-min-boundary", dateFormat: fmt, timePrecision: tp, selected: atMin, min, max: null, expect: true });
      push({ criterion: "AC-only-min-below", dateFormat: fmt, timePrecision: tp, selected: below, min, max: null, expect: false });
      push({ criterion: "AC-only-max-boundary", dateFormat: fmt, timePrecision: tp, selected: atMax, min: null, max, expect: true });
      push({ criterion: "AC-only-max-above", dateFormat: fmt, timePrecision: tp, selected: above, min: null, max, expect: false });
      push({ criterion: "AC-no-bounds", dateFormat: fmt, timePrecision: tp, selected: mid, min: null, max: null, expect: true });
      const eq = midM.format(fmt);
      const eqNext = midM.clone().add(1, unit).format(fmt);
      push({ criterion: "AC-equal-minmax-accepted", dateFormat: fmt, timePrecision: tp, selected: eq, min: eq, max: eq, expect: true });
      push({ criterion: "AC-equal-minmax-outside", dateFormat: fmt, timePrecision: tp, selected: eqNext, min: eq, max: eq, expect: false });
      push({ criterion: "AC-empty-selected-permissive", dateFormat: fmt, timePrecision: tp, selected: "", min, max, expect: true });
      push({ criterion: "AC-invalid-selected-rejected", dateFormat: fmt, timePrecision: tp, selected: "not-a-real-date-value", min, max, expect: false });

      if (tp === "minute" || tp === "second") {
        push({
          criterion: "AC-same-day-time-outside-max",
          dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
          timePrecision: tp,
          selected: "2024-06-15T18:01:00.000Z",
          min: "2024-06-15T08:00:00.000Z",
          max: "2024-06-15T18:00:00.000Z",
          expect: false,
        });
        push({
          criterion: "AC-same-day-time-at-max",
          dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
          timePrecision: tp,
          selected: "2024-06-15T18:00:00.000Z",
          min: "2024-06-15T08:00:00.000Z",
          max: "2024-06-15T18:00:00.000Z",
          expect: true,
        });
      }
    }
  }

  // Explicit offsets: keep ≥2 calendar days outside bounds so local-day granularity
  // (Appsmith None precision) cannot flip the expectation across host timezones.
  const tzOffsets = ["+00:00", "+05:30", "-08:00", "+09:00", "-05:00"];
  for (const off of tzOffsets) {
    for (const tp of ["None", "minute"]) {
      const min = `2024-03-10T00:00:00.000${off}`;
      const max = `2024-03-20T23:59:00.000${off}`;
      push({
        criterion: `AC-tz-offset-mid-${off}`,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: `2024-03-15T12:00:00.000${off}`,
        min,
        max,
        expect: true,
      });
      push({
        criterion: `AC-tz-offset-below-${off}`,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: `2024-03-07T12:00:00.000${off}`,
        min,
        max,
        expect: false,
      });
      push({
        criterion: `AC-tz-offset-above-${off}`,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: `2024-03-23T12:00:00.000${off}`,
        min,
        max,
        expect: false,
      });
    }
  }

  return out;
}

const scenarios = buildScenarios();
let passed = 0;
let failed = 0;
const failures = [];

for (const s of scenarios) {
  const actual = isDateWithinRange(s.selected, s.min, s.max, {
    dateFormat: s.dateFormat,
    timePrecision: s.timePrecision,
  });
  if (actual === s.expect) {
    passed += 1;
  } else {
    failed += 1;
    failures.push({
      id: s.id,
      criterion: s.criterion,
      expect: s.expect,
      actual,
      selected: s.selected,
      min: s.min,
      max: s.max,
      dateFormat: s.dateFormat,
      timePrecision: s.timePrecision,
    });
  }
}

const report = {
  totalGenerated: scenarios.length,
  totalExecuted: scenarios.length,
  passed,
  failed,
  blocked: 0,
  notProven: 0,
  requirementCoverageNote:
    "Coverage measured against generated requirement matrix (formats × precisions × boundary shapes × tz offsets). Not claimed as 100% of all Appsmith DatePicker product surface.",
  failures: failures.slice(0, 50),
};

const outDir = path.join(__dirname, ".agnago-coverage");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "datepicker-exhaustive-report.json"), JSON.stringify(report, null, 2));

console.log("AGNAGO_DATEPICKER_EXHAUSTIVE_REPORT", JSON.stringify(report));
console.log(
  `Executed ${report.totalExecuted} scenarios — PASS=${passed} FAIL=${failed} (no artificial cap)`,
);

if (failed) {
  console.error("First failures:", JSON.stringify(failures.slice(0, 10), null, 2));
  process.exit(1);
}
process.exit(0);
