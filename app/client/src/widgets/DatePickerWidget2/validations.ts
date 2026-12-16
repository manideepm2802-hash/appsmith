/**
 * Shared DatePickerWidget2 range validation.
 *
 * General-purpose inclusive minDate/maxDate checks used by canvas UI and
 * (algorithmically mirrored in) derived.js — no story-specific hardcoded dates.
 */
import moment, { type Moment, type unitOfTime } from "moment";
import { TimePrecision } from "./constants";

export type DateLike = string | Date | Moment | null | undefined;

export type DateRangeValidationOptions = {
  dateFormat?: string;
  /**
   * Appsmith timePrecision controls compare granularity.
   * None → calendar-day inclusive bounds.
   * minute/second/millisecond → inclusive timestamp bounds at that unit.
   */
  timePrecision?: TimePrecision | string | null;
};

function hasTimeTokens(fmt?: string): boolean {
  if (!fmt) return false;
  return /[HhmsS]/.test(fmt);
}

/**
 * Parse selected/min/max values into a Moment (or null when empty/invalid).
 * Does not fall back to "now" — invalid inputs must fail closed for range checks.
 */
export function parseDateValue(
  value: DateLike,
  dateFormat?: string,
): Moment | null {
  if (value == null || value === "") return null;

  if (moment.isMoment(value)) {
    return value.isValid() ? value.clone() : null;
  }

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
    // Fail closed — do not loose-parse arbitrary strings (avoids inventing dates / Moment deprecations).
    return null;
  }

  return null;
}

function resolveGranularity(
  timePrecision?: TimePrecision | string | null,
  dateFormat?: string,
): unitOfTime.StartOf | undefined {
  const tp = String(timePrecision || "");
  switch (tp) {
    case TimePrecision.NONE:
    case "None":
      return "day";
    case TimePrecision.MINUTE:
    case "minute":
      return "minute";
    case TimePrecision.SECOND:
    case "second":
      return "second";
    case TimePrecision.MILLISECOND:
    case "millisecond":
      return "millisecond";
    default:
      // Prefer format hints when precision unset (legacy / helper-only callers).
      return hasTimeTokens(dateFormat) ? undefined : "day";
  }
}

/**
 * Inclusive range check for DatePicker selected value vs configured bounds.
 *
 * - Empty/null selected → true (required-field rules are handled separately).
 * - Invalid selected → false.
 * - Invalid min/max bound → that bound is ignored (cannot silently invent a bound),
 *   matching derived.js behavior of only applying valid Date bounds.
 * - Reversed bounds (min > max) → selected must fail both sameOrAfter(min) and
 *   sameOrBefore(max), so typically false for any real date.
 */
export function isDateWithinRange(
  date: DateLike,
  minDate?: DateLike,
  maxDate?: DateLike,
  options: DateRangeValidationOptions = {},
): boolean {
  if (date == null || date === "") return true;

  const { dateFormat, timePrecision } = options;
  const selected = parseDateValue(date, dateFormat);
  if (!selected) return false;

  const granularity = resolveGranularity(timePrecision, dateFormat);
  const min = minDate != null && minDate !== "" ? parseDateValue(minDate, dateFormat) : null;
  const max = maxDate != null && maxDate !== "" ? parseDateValue(maxDate, dateFormat) : null;

  // Invalid configured bound: ignore that side (do not invent dates).
  const effectiveMin = min && min.isValid() ? min : null;
  const effectiveMax = max && max.isValid() ? max : null;

  if (effectiveMin && effectiveMax) {
    if (granularity) {
      return selected.isBetween(effectiveMin, effectiveMax, granularity, "[]");
    }
    return (
      selected.isSameOrAfter(effectiveMin) && selected.isSameOrBefore(effectiveMax)
    );
  }

  if (effectiveMin) {
    return selected.isSameOrAfter(effectiveMin, granularity);
  }

  if (effectiveMax) {
    return selected.isSameOrBefore(effectiveMax, granularity);
  }

  return true;
}

/** Alias matching AgnaGo / story naming. */
export const parseDate = parseDateValue;
