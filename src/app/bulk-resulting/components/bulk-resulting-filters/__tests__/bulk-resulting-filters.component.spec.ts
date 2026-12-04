import { Component, Directive, forwardRef, inject, Injector, Input } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl, NgForm } from '@angular/forms';
import { FormFieldControl, ValidationError } from '@cpp/pdk';
import {
  OrganisationUnit,
  OrganisationUnitAutosuggestComponent,
  RotaBusinessType,
  RotaBusinessTypeSelectComponent
} from '@cpp/reference-data';
import { BulkResultingFiltersComponent } from '../bulk-resulting-filters.component';
import { BulkResultingFilters } from '../../../model';

@Directive()
abstract class MockFormControl implements ControlValueAccessor, FormFieldControl {
  @Input() id: string;
  @Input() ariaDescribedBy: string | null = null;
  readonly controlType = 'mock';
  readonly multi = false;
  value: unknown;
  private readonly injector = inject(Injector);
  private onChange: (value: unknown) => void = () => {};
  get ngControl(): NgControl {
    return this.injector.get(NgControl);
  }
  writeValue(value: unknown): void {
    this.value = value;
  }
  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(): void {}
  // what a user's choice in the real control does
  choose(value: unknown): void {
    this.value = value;
    this.onChange(value);
  }
}

@Component({
  selector: 'cpp-organisation-unit-autosuggest',
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MockCourtAutosuggest),
      multi: true
    },
    { provide: FormFieldControl, useExisting: forwardRef(() => MockCourtAutosuggest) }
  ]
})
class MockCourtAutosuggest extends MockFormControl {
  @Input() jurisdictionCode: string;
}

@Component({
  selector: 'cpp-rota-business-type-select',
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MockBusinessTypeSelect),
      multi: true
    },
    { provide: FormFieldControl, useExisting: forwardRef(() => MockBusinessTypeSelect) }
  ]
})
class MockBusinessTypeSelect extends MockFormControl {
  @Input() jurisdiction: string;
  @Input() placeholder: string;
  @Input() justified: boolean;
  @Input() filterBy: (businessType?: RotaBusinessType) => boolean;
}

describe('BulkResultingFiltersComponent', () => {
  let fixture: ComponentFixture<BulkResultingFiltersComponent>;
  let component: BulkResultingFiltersComponent;
  let emittedErrors: ValidationError[] | null;
  let submitted: BulkResultingFilters[];
  let resets: number;

  const setup = (initialValues: BulkResultingFilters = { courtSession: 'ANY' }) => {
    TestBed.configureTestingModule({
      imports: [BulkResultingFiltersComponent],
      teardown: { destroyAfterEach: false }
    }).overrideComponent(BulkResultingFiltersComponent, {
      remove: { imports: [OrganisationUnitAutosuggestComponent, RotaBusinessTypeSelectComponent] },
      add: { imports: [MockCourtAutosuggest, MockBusinessTypeSelect] }
    });
    fixture = TestBed.createComponent(BulkResultingFiltersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('initialValues', initialValues);
    emittedErrors = null;
    submitted = [];
    resets = 0;
    component.errors.subscribe(errors => (emittedErrors = errors));
    component.submitForm.subscribe(values => submitted.push(values));
    component.resetFilters.subscribe(() => resets++);
    fixture.detectChanges();
  };

  const form = (): NgForm => fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);

  const submit = () => {
    fixture.debugElement.query(By.css('form')).triggerEventHandler('submit', {});
    fixture.detectChanges();
    tick();
  };

  const messages = () => (emittedErrors ?? []).map(error => error.message);

  const setValue = (name: string, value: unknown) => {
    form().controls[name].setValue(value);
    fixture.detectChanges();
  };

  it('should ask for a court and a hearing date when both are missing', fakeAsync(() => {
    setup();
    tick();

    submit();

    expect(messages()).toEqual(['Select a court', 'Enter a hearing date']);
    expect(submitted).toEqual([]);
  }));

  it('should refuse a hearing date that is not a real date', fakeAsync(() => {
    setup();
    tick();
    setValue('courtCentre', { oucode: 'B01LY00' } as OrganisationUnit);
    setValue('hearingDate', '2025-02-31');

    submit();

    expect(messages()).toEqual(['Hearing date must be a real date']);
    expect(submitted).toEqual([]);
  }));

  it('should refuse a hearing date in the future', fakeAsync(() => {
    setup();
    tick();
    setValue('courtCentre', { oucode: 'B01LY00' } as OrganisationUnit);
    setValue('hearingDate', '2099-01-01');

    submit();

    expect(messages()).toEqual(['Hearing date must be today or in the past']);
    expect(submitted).toEqual([]);
  }));

  it('should submit a past hearing date with the court', fakeAsync(() => {
    setup();
    tick();
    const courtCentre = { oucode: 'B01LY00' } as OrganisationUnit;
    setValue('courtCentre', courtCentre);
    setValue('hearingDate', '2020-01-31');

    submit();

    expect(messages()).toEqual([]);
    expect(submitted).toEqual([
      expect.objectContaining({ courtCentre, hearingDate: '2020-01-31', courtSession: 'ANY' })
    ]);
  }));

  it('should clear the form, the errors and tell the container when the filters are reset', fakeAsync(() => {
    setup({
      courtSession: 'AM',
      hearingDate: '2024-08-13',
      courtCentre: {
        oucode: 'B01LY00',
        courtrooms: [{ id: 'room-1', courtroomName: 'Courtroom 1' }]
      } as OrganisationUnit
    });
    tick();
    expect(component.courtroomOptions).toHaveLength(1);

    fixture.debugElement
      .query(By.css('[data-test-id="reset-form"]'))
      .triggerEventHandler('click', {});
    fixture.detectChanges();
    tick();

    expect(form().value.courtCentre).toBeNull();
    expect(form().value.hearingDate).toBeFalsy();
    expect(form().value.courtSession).toBe('ANY');
    expect(component.courtroomOptions).toEqual([]);
    expect(emittedErrors).toEqual([]);
    expect(resets).toBe(1);
  }));

  it('should clear the courtroom when a different court is chosen', fakeAsync(() => {
    setup({
      courtSession: 'ANY',
      courtCentre: {
        id: 'court-a',
        oucode: 'B01LY00',
        courtrooms: [{ id: 'room-a1', courtroomName: 'Courtroom 1' }]
      } as OrganisationUnit
    });
    tick();
    setValue('courtRoomId', 'room-a1');
    setValue('hearingDate', '2020-01-31');

    const courtB = {
      id: 'court-b',
      oucode: 'B01LY01',
      courtrooms: [{ id: 'room-b1', courtroomName: 'Courtroom 1' }]
    } as OrganisationUnit;
    fixture.debugElement.query(By.directive(MockCourtAutosuggest)).componentInstance.choose(courtB);
    fixture.detectChanges();

    submit();

    expect(component.courtroomOptions).toEqual([{ value: 'room-b1', label: 'Courtroom 1' }]);
    expect(submitted).toHaveLength(1);
    expect(submitted[0].courtCentre).toEqual(courtB);
    expect(submitted[0].courtRoomId).toBeFalsy();
  }));

  it('should keep the courtroom when the same court is chosen again', fakeAsync(() => {
    const courtA = {
      id: 'court-a',
      oucode: 'B01LY00',
      courtrooms: [{ id: 'room-a1', courtroomName: 'Courtroom 1' }]
    } as OrganisationUnit;
    setup({ courtSession: 'ANY', courtCentre: courtA });
    tick();
    setValue('courtRoomId', 'room-a1');
    setValue('hearingDate', '2020-01-31');

    fixture.debugElement
      .query(By.directive(MockCourtAutosuggest))
      .componentInstance.choose({ ...courtA });
    fixture.detectChanges();

    submit();

    expect(submitted[0].courtRoomId).toBe('room-a1');
  }));

  it('should offer only the business types the service accepts', () => {
    setup();
    const select = fixture.debugElement.query(By.directive(MockBusinessTypeSelect))
      .componentInstance as MockBusinessTypeSelect;
    expect(select.filterBy).toBe(component.isBulkBusinessType);
    expect(select.jurisdiction).toBe('ALL');

    const businessType = (typeCode: string) => ({ typeCode } as unknown as RotaBusinessType);

    expect(component.isBulkBusinessType(businessType('ENF'))).toBe(true);
    expect(component.isBulkBusinessType(businessType('ENF_AUTO'))).toBe(true);
    expect(component.isBulkBusinessType(businessType('TRI'))).toBe(false);
    expect(component.isBulkBusinessType(undefined)).toBe(false);
  });
});
