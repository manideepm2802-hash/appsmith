import moment from "moment";
import { TimePrecision } from "./constants";
import { isDateWithinRange, parseDateValue } from "./validations";
import derivedProperty from "./widget/derived";
import _ from "lodash";

describe("DatePickerWidget2 validations — shared range helper", () => {
  const fmt = "YYYY-MM-DD";
  const min = "2024-01-10";
  const max = "2024-01-20";

  it("AC1: minimum boundary date is accepted (inclusive)", () => {
    expect(
      isDateWithinRange(min, min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(true);
  });

  it("AC2: maximum boundary date is accepted (inclusive)", () => {
    expect(
      isDateWithinRange(max, min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(true);
  });

  it("AC3: dates outside the configured range are rejected", () => {
    expect(
      isDateWithinRange("2024-01-09", min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(false);
    expect(
      isDateWithinRange("2024-01-21", min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(false);
  });

  it("AC4: mid-range accepted across formats / Moment / Date", () => {
    expect(
      isDateWithinRange("2024-01-15", min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(true);
    expect(
      isDateWithinRange(moment("2024-01-15", fmt), moment(min, fmt), moment(max, fmt), {
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(true);
    expect(
      isDateWithinRange(new Date("2024-01-15T12:00:00.000Z"), min, max, {
        dateFormat: fmt,
        timePrecision: TimePrecision.NONE,
      }),
    ).toBe(true);
  });

  it("AC5: empty/null selected is permissive (required handled separately)", () => {
    expect(isDateWithinRange(null, min, max, { dateFormat: fmt })).toBe(true);
    expect(isDateWithinRange("", min, max, { dateFormat: fmt })).toBe(true);
  });

  it("rejects invalid selected strings", () => {
    expect(
      isDateWithinRange("not-a-date", min, max, { dateFormat: fmt }),
    ).toBe(false);
  });

  it("minute precision rejects same-day time outside max (UI loophole regression)", () => {
    expect(
      isDateWithinRange(
        "2021-12-01T05:50:00.000Z",
        "2021-12-01T05:48:00.000Z",
        "2021-12-01T05:49:00.000Z",
        { timePrecision: TimePrecision.MINUTE },
      ),
    ).toBe(false);
  });

  it("minute precision accepts exact min/max timestamps", () => {
    expect(
      isDateWithinRange(
        "2021-12-01T05:48:00.000Z",
        "2021-12-01T05:48:00.000Z",
        "2021-12-01T05:49:00.000Z",
        { timePrecision: TimePrecision.MINUTE },
      ),
    ).toBe(true);
    expect(
      isDateWithinRange(
        "2021-12-01T05:49:00.000Z",
        "2021-12-01T05:48:00.000Z",
        "2021-12-01T05:49:00.000Z",
        { timePrecision: TimePrecision.MINUTE },
      ),
    ).toBe(true);
  });

  it("parity: helper matches derived.js for None day-boundary inclusivity", () => {
    const { isValidDate } = derivedProperty;
    const cases = [
      {
        selectedDate: "2021-09-02T00:00:00.000Z",
        minDate: "2021-09-02T05:48:00.000Z",
        maxDate: "2021-09-03T05:49:00.000Z",
        timePrecision: "None",
        expect: true,
      },
      {
        selectedDate: "2021-09-03T00:00:00.000Z",
        minDate: "2021-09-02T05:48:00.000Z",
        maxDate: "2021-09-03T05:49:00.000Z",
        timePrecision: "None",
        expect: true,
      },
      {
        selectedDate: "2021-09-04T00:00:00.000Z",
        minDate: "2021-09-02T05:48:00.000Z",
        maxDate: "2021-09-03T05:49:00.000Z",
        timePrecision: "None",
        expect: false,
      },
    ];
    for (const c of cases) {
      const derived = isValidDate(
        { isRequired: true, ...c },
        moment,
        _,
      );
      const helper = isDateWithinRange(c.selectedDate, c.minDate, c.maxDate, {
        timePrecision: c.timePrecision,
      });
      expect(helper).toBe(c.expect);
      expect(derived).toBe(c.expect);
      expect(helper).toBe(derived);
    }
  });

  it("parseDateValue does not invent now on invalid input", () => {
    expect(parseDateValue("garbage", fmt)).toBeNull();
  });
});
