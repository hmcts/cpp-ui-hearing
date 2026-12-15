import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PdkFormFieldComponent } from '@cpp/pdk';
import { AttendanceTypeEnum } from '../../../../core';
import { BulkResultDefendantPresenceComponent } from '../bulk-result-defendant-presence.component';

describe('BulkResultDefendantPresenceComponent', () => {
  let fixture: ComponentFixture<BulkResultDefendantPresenceComponent>;
  let component: BulkResultDefendantPresenceComponent;
  let selectedOptionChangeEvents: AttendanceTypeEnum[];

  beforeEach(() => {
    selectedOptionChangeEvents = [];

    TestBed.configureTestingModule({
      imports: [BulkResultDefendantPresenceComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(BulkResultDefendantPresenceComponent);
    component = fixture.componentInstance;
    component.selectedOptionChange.subscribe(event => selectedOptionChangeEvents.push(event));
    fixture.detectChanges();
  });

  it('should pass "Is the defendant present?" as the form field label', () => {
    const formField = fixture.debugElement.query(By.directive(PdkFormFieldComponent));

    expect(formField.attributes['label']).toBe('Is the defendant present?');
  });

  it('should expose the three presence options with their full label text', () => {
    expect(component.options.map(option => option.label)).toEqual([
      'In person (if produced from prison, check custody establishment is recorded correctly)',
      'By video link (check custody establishment is recorded correctly)',
      'Not present'
    ]);
  });

  it('should emit selectedOptionChange when an option is selected', () => {
    component.onSelectedOptionChange(AttendanceTypeEnum.NOT_PRESENT);

    expect(selectedOptionChangeEvents).toEqual([AttendanceTypeEnum.NOT_PRESENT]);
  });
});
