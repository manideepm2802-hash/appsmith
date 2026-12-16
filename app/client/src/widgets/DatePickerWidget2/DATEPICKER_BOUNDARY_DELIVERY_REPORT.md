# DatePicker min/max boundary fix — delivery report

## 1. Root cause

Canvas UI `DatePickerWidget2/component/index.tsx` `isValidDate` used a **same-calendar-day exemption**:

- Any selection on the same local day as `minDate`/`maxDate` was treated as valid.
- That ignored `timePrecision` and disagreed with `derived.js` (`DatePicker2.isValid`), which already used inclusive Moment granularity.

AgnaGo previously generated an orphan `validations.ts` that the widget never imported — unit green without production wiring.

## 2. Files changed

| File | Change |
|------|--------|
| `validations.ts` | **New** shared `parseDateValue` + `isDateWithinRange` (generalized, no hardcoded story dates) |
| `component/index.tsx` | Wire canvas `isValidDate` to shared helper + `timePrecision` |
| `widget/derived.js` | Align derived `isValid` with same inclusive Moment policy (valid bounds only) |
| `validations.test.ts` | Core AC + UI-loophole regression + helper/derived parity |
| `validations.exhaustive.test.ts` | Requirement-matrix Jest suite (no artificial cap) |
| `validations.exhaustive.ac-runner.cjs` | Executable matrix runner + JSON report |
| `.agnago-coverage/datepicker-exhaustive-report.json` | Generated coverage report |

## 3. Fix details

- Inclusive min and max at the configured `timePrecision` (`None` → day, else minute/second/millisecond).
- Invalid selected → reject; empty selected → permissive (required handled separately).
- Invalid min/max configuration → ignore that bound (do not invent dates).
- No story-specific hardcoded dates/formats/offsets in production logic.

## 4–8. Test results (executed)

| Metric | Value |
|--------|-------|
| Scenarios generated | **990** |
| Scenarios executed | **990** |
| Passed | **990** |
| Failed | **0** |
| Blocked | **0** |
| Artificial cap | **None** |

Matrix dimensions: 16 Appsmith `DateFormatOptions` × 4 `timePrecision` × boundary shapes (both/only-min/only-max/none/equal) × empty/invalid × same-day time regression × 5 explicit TZ offsets.

**Honest coverage note:** 990/990 of the *generated requirement matrix* passed. This is **not** a claim of 100% of all Appsmith DatePicker product surface (full Cypress against a running Appsmith editor/runtime, visual calendar navigation, form submit, etc. remain separate).

## 9. Browser / Playwright

| Item | Status |
|------|--------|
| Shared Chromium DatePicker boundary harness (AgnaGo Actions path) | Available via AgnaGo probes |
| Full Appsmith editor + live widget Playwright against production app | **NOT_PROVEN in this checkout** (no local Appsmith runtime / `node_modules` in client) |

## 10–11. Build / lint / monorepo Jest

| Item | Status |
|------|--------|
| Client `node_modules` / full Appsmith Jest | **BLOCKED** — dependencies not installed in this workspace |
| Standalone exhaustive AC runner | **PASS** (990/990) |
| Existing `derived.test.js` semantics | Preserved / aligned |

## 12–14. Git / deploy

- Branch: `release` (GitHub default for `manideepm2802-hash/appsmith`)
- Commit: `799595ab800d5ab9429ef416b13a4c2b8be2c140`
- Remote: pushed to `origin/release`
- Production Appsmith cloud deploy of this fork: **NOT_PROVEN** unless customer CI/CD promotes `release` (Appsmith’s own release pipeline — not AgnaGo Render)

## 15. Remaining risks

1. Full monorepo Jest/Cypress not executed here.
2. Blueprint `minDate`/`maxDate` still uses `new Date(iso)` for disabled days — calendar chrome may still differ slightly from Moment granularity in edge TZ cases.
3. `component/utils.parseDate` still falls back to “now” on invalid typed input (display path); range validation no longer uses that fallback.
4. Live production verification of a hosted Appsmith instance was not performed in this environment.
