import { Directive, forwardRef } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';
import { getCPPDate } from '../../../core';

export const HEARING_DATE_RANGE_WEEKS = 4;

@Directive({
  selector: '[hearingDateRangeValidator]',
  providers: [
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => HearingDateRangeValidator),
      multi: true
    }
  ]
})
export class HearingDateRangeValidator implements Validator {
  validate(c: AbstractControl): ValidationErrors | null {
    if (!c.value) {
      return null;
    }

    const cppDate = getCPPDate();
    const selectedDate = cppDate.localDate(c.value);
    const today = cppDate.startOf(cppDate.getCurrentDate());
    const maxDate = cppDate.add(today, HEARING_DATE_RANGE_WEEKS, 'week');

    if (cppDate.isBefore(selectedDate, today)) {
      return { hearingDateBeforeToday: true };
    }

    if (cppDate.isAfter(selectedDate, maxDate)) {
      return { hearingDateAfterRange: true };
    }

    return null;
  }
}
