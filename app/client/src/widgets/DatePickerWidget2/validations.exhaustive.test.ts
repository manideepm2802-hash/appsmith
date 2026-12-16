/**
 * Exhaustive requirement-driven DatePicker range matrix.
 *
 * Scenario count is derived from meaningful combinations of:
 * - Appsmith DateFormatOptions (from repository constants)
 * - Boundary shapes (min/max/only-min/only-max/equal/none)
 * - timePrecision values supported by the widget
 * - Offset units (day / minute) relative to bounds
 *
 * No artificial truncate/sample/cap — every generated row is executed.
 */
import moment from "moment";
import { DateFormatOptions } from "./widget/constants";
import { TimePrecision } from "./constants";
import { isDateWithinRange } from "./validations";
import derivedProperty from "./widget/derived";
import _ from "lodash";

type Scenario = {
  id: string;
  criterion: string;
  dateFormat: string;
  timePrecision: string;
  selected: string;
  min: string | null;
  max: string | null;
  expect: boolean;
  testType: "unit" | "parity";
};

const FORMATS = DateFormatOptions.map((o) => o.value);
const PRECISIONS = [
  TimePrecision.NONE,
  TimePrecision.MINUTE,
  TimePrecision.SECOND,
  TimePrecision.MILLISECOND,
];

function formatWith(fmt: string, m: moment.Moment): string {
  return m.format(fmt);
}

function buildScenarios(): Scenario[] {
  const out: Scenario[] = [];
  let n = 0;
  const push = (s: Omit<Scenario, "id">) => {
    n += 1;
    out.push({ ...s, id: `DP-EXH-${String(n).padStart(5, "0")}` });
  };

  // Anchor day in local-safe ISO-like construction via moment
  const baseDay = moment("2024-06-15T12:00:00.000Z");

  for (const fmt of FORMATS) {
    const hasTime = /[HhmsS]/.test(fmt);
    for (const tp of PRECISIONS) {
      const unit = !hasTime || tp === TimePrecision.NONE ? "day" : "minute";
      const minM = baseDay.clone().subtract(5, "days").hour(8).minute(0).second(0).millisecond(0);
      const maxM = baseDay.clone().add(5, "days").hour(18).minute(0).second(0).millisecond(0);
      const midM = baseDay.clone();
      const beforeMin = minM.clone().subtract(1, unit);
      const afterMax = maxM.clone().add(1, unit);
      const exactMin = minM.clone();
      const exactMax = maxM.clone();

      const min = formatWith(fmt, minM);
      const max = formatWith(fmt, maxM);
      const mid = formatWith(fmt, midM);
      const below = formatWith(fmt, beforeMin);
      const above = formatWith(fmt, afterMax);
      const atMin = formatWith(fmt, exactMin);
      const atMax = formatWith(fmt, exactMax);

      // A. Both bounds
      push({
        criterion: "AC-min-inclusive",
        dateFormat: fmt,
        timePrecision: tp,
        selected: atMin,
        min,
        max,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-max-inclusive",
        dateFormat: fmt,
        timePrecision: tp,
        selected: atMax,
        min,
        max,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-mid-accepted",
        dateFormat: fmt,
        timePrecision: tp,
        selected: mid,
        min,
        max,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-below-min-rejected",
        dateFormat: fmt,
        timePrecision: tp,
        selected: below,
        min,
        max,
        expect: false,
        testType: "unit",
      });
      push({
        criterion: "AC-above-max-rejected",
        dateFormat: fmt,
        timePrecision: tp,
        selected: above,
        min,
        max,
        expect: false,
        testType: "unit",
      });

      // B. Only min / only max / none
      push({
        criterion: "AC-only-min-boundary",
        dateFormat: fmt,
        timePrecision: tp,
        selected: atMin,
        min,
        max: null,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-only-min-below",
        dateFormat: fmt,
        timePrecision: tp,
        selected: below,
        min,
        max: null,
        expect: false,
        testType: "unit",
      });
      push({
        criterion: "AC-only-max-boundary",
        dateFormat: fmt,
        timePrecision: tp,
        selected: atMax,
        min: null,
        max,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-only-max-above",
        dateFormat: fmt,
        timePrecision: tp,
        selected: above,
        min: null,
        max,
        expect: false,
        testType: "unit",
      });
      push({
        criterion: "AC-no-bounds",
        dateFormat: fmt,
        timePrecision: tp,
        selected: mid,
        min: null,
        max: null,
        expect: true,
        testType: "unit",
      });

      // C. Equal min=max
      const eq = formatWith(fmt, midM);
      const eqNext = formatWith(fmt, midM.clone().add(1, unit));
      push({
        criterion: "AC-equal-minmax-accepted",
        dateFormat: fmt,
        timePrecision: tp,
        selected: eq,
        min: eq,
        max: eq,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-equal-minmax-outside",
        dateFormat: fmt,
        timePrecision: tp,
        selected: eqNext,
        min: eq,
        max: eq,
        expect: false,
        testType: "unit",
      });

      // D. Empty / invalid
      push({
        criterion: "AC-empty-selected-permissive",
        dateFormat: fmt,
        timePrecision: tp,
        selected: "",
        min,
        max,
        expect: true,
        testType: "unit",
      });
      push({
        criterion: "AC-invalid-selected-rejected",
        dateFormat: fmt,
        timePrecision: tp,
        selected: "not-a-real-date-value",
        min,
        max,
        expect: false,
        testType: "unit",
      });

      // E. Same-day time window (regression for UI day-loophole) — ISO selected when format has no time
      if (tp === TimePrecision.MINUTE || tp === TimePrecision.SECOND) {
        push({
          criterion: "AC-same-day-time-outside-max",
          dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
          timePrecision: tp,
          selected: "2024-06-15T18:01:00.000Z",
          min: "2024-06-15T08:00:00.000Z",
          max: "2024-06-15T18:00:00.000Z",
          expect: false,
          testType: "unit",
        });
        push({
          criterion: "AC-same-day-time-at-max",
          dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
          timePrecision: tp,
          selected: "2024-06-15T18:00:00.000Z",
          min: "2024-06-15T08:00:00.000Z",
          max: "2024-06-15T18:00:00.000Z",
          expect: true,
          testType: "unit",
        });
      }
    }
  }

  // F. Explicit timezone offset strings (ISO) × precision
  const tzOffsets = ["+00:00", "+05:30", "-08:00", "+09:00", "-05:00"];
  for (const off of tzOffsets) {
    for (const tp of [TimePrecision.NONE, TimePrecision.MINUTE]) {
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
        testType: "unit",
      });
      push({
        criterion: `AC-tz-offset-below-${off}`,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: `2024-03-07T12:00:00.000${off}`,
        min,
        max,
        expect: false,
        testType: "unit",
      });
      push({
        criterion: `AC-tz-offset-above-${off}`,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: `2024-03-23T12:00:00.000${off}`,
        min,
        max,
        expect: false,
        testType: "unit",
      });
    }
  }

  // G. Parity subset — helper vs derived for ISO + each precision (full AC set)
  for (const tp of PRECISIONS) {
    const fixtures = [
      {
        criterion: "PARITY-in-range",
        selected: "2021-12-01T05:49:24.753Z",
        min: "1920-12-31T18:30:00.000Z",
        max: "2121-12-31T18:29:00.000Z",
        expect: true,
      },
      {
        criterion: "PARITY-out-of-range",
        selected: "2122-12-31T18:29:00.000Z",
        min: "1920-12-31T18:30:00.000Z",
        max: "2121-12-31T18:29:00.000Z",
        expect: false,
      },
      {
        criterion: "PARITY-minute-outside",
        selected: "2021-12-01T05:50:00.000Z",
        min: "2021-12-01T05:48:00.000Z",
        max: "2021-12-01T05:49:00.000Z",
        expect: tp === TimePrecision.NONE ? true : false,
      },
    ];
    for (const f of fixtures) {
      push({
        criterion: f.criterion,
        dateFormat: "YYYY-MM-DDTHH:mm:ss.sssZ",
        timePrecision: tp,
        selected: f.selected,
        min: f.min,
        max: f.max,
        expect: f.expect,
        testType: "parity",
      });
    }
  }

  return out;
}

const SCENARIOS = buildScenarios();

describe(`DatePickerWidget2 exhaustive matrix (${SCENARIOS.length} scenarios, no artificial cap)`, () => {
  it("reports generated scenario count (coverage baseline)", () => {
    // eslint-disable-next-line no-console
    console.log(
      JSON.stringify(
        {
          totalGenerated: SCENARIOS.length,
          byCriterion: SCENARIOS.reduce<Record<string, number>>((acc, s) => {
            acc[s.criterion] = (acc[s.criterion] || 0) + 1;
            return acc;
          }, {}),
          formats: FORMATS.length,
          precisions: PRECISIONS.length,
        },
        null,
        2,
      ),
    );
    expect(SCENARIOS.length).toBeGreaterThan(100);
  });

  describe.each(SCENARIOS.map((s) => [s.id, s]))("%s", (_id, scenario) => {
    const s = scenario as Scenario;

    it(`${s.criterion} → expect ${s.expect}`, () => {
      const helper = isDateWithinRange(s.selected, s.min, s.max, {
        dateFormat: s.dateFormat,
        timePrecision: s.timePrecision,
      });
      expect(helper).toBe(s.expect);

      if (s.testType === "parity") {
        const derived = derivedProperty.isValidDate(
          {
            isRequired: true,
            selectedDate: s.selected,
            minDate: s.min || undefined,
            maxDate: s.max || undefined,
            timePrecision: s.timePrecision,
          },
          moment,
          _,
        );
        expect(derived).toBe(helper);
      }
    });
  });
});
