/* eslint-disable @typescript-eslint/no-unused-vars*/
/**
 * Derived DatePicker2.isValid — must stay algorithmically aligned with
 * ../validations.ts isDateWithinRange (inclusive min/max + timePrecision).
 */
export default {
  isValidDate: (props, moment, _) => {
    if (!props.selectedDate && !props.isRequired) {
      return true;
    }

    if (!props.selectedDate) {
      return !props.isRequired;
    }

    const selectedDate = moment(props.selectedDate);
    if (!selectedDate.isValid()) {
      return false;
    }

    const minRaw = props.minDate ? moment(props.minDate) : null;
    const maxRaw = props.maxDate ? moment(props.maxDate) : null;
    const minDate = minRaw && minRaw.isValid() ? minRaw : null;
    const maxDate = maxRaw && maxRaw.isValid() ? maxRaw : null;

    let granularity,
      inclusivity = "[]";

    switch (props.timePrecision) {
      case "None":
        granularity = "day";
        break;
      case "second":
      case "minute":
      case "millisecond":
        granularity = props.timePrecision;
        break;
      default:
        granularity = undefined;
        inclusivity = undefined;
    }

    if (minDate && maxDate) {
      if (granularity) {
        return selectedDate.isBetween(minDate, maxDate, granularity, inclusivity);
      }
      return (
        selectedDate.isSameOrAfter(minDate) && selectedDate.isSameOrBefore(maxDate)
      );
    }

    if (minDate) {
      return selectedDate.isSameOrAfter(minDate, granularity);
    }

    if (maxDate) {
      return selectedDate.isSameOrBefore(maxDate, granularity);
    }

    return true;
  },
  //
};
