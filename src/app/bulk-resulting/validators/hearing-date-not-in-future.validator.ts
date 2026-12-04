import { Directive, forwardRef } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';
import { getCPPDate } from '../../core';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Refuses a hearing date after today, as the bulk resulting service does. Empty or
 * malformed values are left to the required and date format checks.
 */
export function validateHearingDateNotInFuture(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (typeof value !== 'string' || !ISO_DATE.test(value)) {
    return null;
  }
  const cppDate = getCPPDate();
  const today = cppDate.format(cppDate.getCurrentDate(), cppDate.US_DATE_FORMAT);
  return value > today ? { hearingDateInFuture: true } : null;
}

@Directive({
  selector: '[hearingDateNotInFutureValidator]',
  providers: [
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => HearingDateNotInFutureValidator),
      multi: true
    }
  ]
})
export class HearingDateNotInFutureValidator implements Validator {
  validate(control: AbstractControl): ValidationErrors | null {
    return validateHearingDateNotInFuture(control);
  }
}
