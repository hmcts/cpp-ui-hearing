import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, NgForm } from '@angular/forms';
import { PdkDatePickerInputComponent } from '@cpp/pdk';
import moment from 'moment';
import { CommonModule } from '@angular/common';
import { HearingDateRangeValidator } from './hearing-date-range.validator';

let todaysDate = new Date();
jest.mock('../../../core/utils/cpp-date', () => {
  const cppDateModule = jest.requireActual('../../../core/utils/cpp-date');
  return {
    ...cppDateModule,
    getCPPDate: () => {
      const actualCPPDate = cppDateModule.getCPPDate();
      actualCPPDate.getCurrentDate = jest.fn().mockReturnValue(todaysDate);
      return actualCPPDate;
    }
  };
});

describe('Hearing Date Range Validator', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let form: NgForm;

  beforeEach(() => {
    todaysDate = moment().set('date', 7).toDate();

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      teardown: { destroyAfterEach: false }
    });

    fixture = TestBed.createComponent(TestHostComponent);
    form = fixture.debugElement.children[0].injector.get(NgForm);
    fixture.detectChanges();
  });

  it('should pass validation when selected date is todays date', () => {
    const dateInput = form.controls['hearingDateFilter'];
    dateInput.setValue(moment(todaysDate).format('YYYY-MM-DD'));
    fixture.detectChanges();

    expect(form.valid).toEqual(true);
  });

  it('should pass validation when selected date is exactly 4 weeks from today', () => {
    const dateInput = form.controls['hearingDateFilter'];
    dateInput.setValue(moment(todaysDate).add(4, 'week').format('YYYY-MM-DD'));
    fixture.detectChanges();

    expect(form.valid).toEqual(true);
  });

  it('should fail validation when selected date is before today', () => {
    const dateInput = form.controls['hearingDateFilter'];
    dateInput.setValue(moment(todaysDate).subtract(1, 'day').format('YYYY-MM-DD'));
    fixture.detectChanges();

    expect(form.valid).toEqual(false);
    expect(dateInput.errors['hearingDateBeforeToday']).toBe(true);
  });

  it('should fail validation when selected date is more than 4 weeks from today', () => {
    const dateInput = form.controls['hearingDateFilter'];
    dateInput.setValue(moment(todaysDate).add(4, 'week').add(1, 'day').format('YYYY-MM-DD'));
    fixture.detectChanges();

    expect(form.valid).toEqual(false);
    expect(dateInput.errors['hearingDateAfterRange']).toBe(true);
  });

  it('should be inert when no date is selected', () => {
    const dateInput = form.controls['hearingDateFilter'];
    dateInput.setValue(null);
    fixture.detectChanges();

    expect(dateInput.errors).toBeNull();
  });
});

@Component({
  selector: 'test-host-component',
  template: `
    <form>
      <pdk-date-picker-input
        name="hearingDateFilter"
        [id]="'hearingDateFilter'"
        [ngModel]="hearingDate"
        hearingDateRangeValidator
      >
      </pdk-date-picker-input>
    </form>
  `,
  imports: [FormsModule, PdkDatePickerInputComponent, HearingDateRangeValidator, CommonModule]
})
class TestHostComponent {
  hearingDate = moment(new Date()).format('YYYY-MM-DD');
}
