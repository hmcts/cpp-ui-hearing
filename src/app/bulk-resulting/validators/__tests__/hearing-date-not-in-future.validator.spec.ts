import { FormControl } from '@angular/forms';
import { validateHearingDateNotInFuture } from '../hearing-date-not-in-future.validator';

describe('validateHearingDateNotInFuture', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 4, 10, 0, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should accept today', () => {
    expect(validateHearingDateNotInFuture(new FormControl('2026-12-04'))).toBeNull();
  });

  it('should accept any past date', () => {
    expect(validateHearingDateNotInFuture(new FormControl('2020-01-31'))).toBeNull();
  });

  it('should refuse tomorrow', () => {
    expect(validateHearingDateNotInFuture(new FormControl('2026-12-05'))).toEqual({
      hearingDateInFuture: true
    });
  });

  it.each([null, '', '    -12-05', '2026-12-5'])(
    'should leave %p to the required and format checks',
    value => {
      expect(validateHearingDateNotInFuture(new FormControl(value))).toBeNull();
    }
  );
});
