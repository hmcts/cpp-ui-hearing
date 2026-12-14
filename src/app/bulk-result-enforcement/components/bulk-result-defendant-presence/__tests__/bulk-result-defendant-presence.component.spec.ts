import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PdkRadioButtonComponent } from '@cpp/pdk';
import {
  BulkResultDefendantPresenceComponent,
  BulkResultDefendantPresenceOption
} from '../bulk-result-defendant-presence.component';

describe('BulkResultDefendantPresenceComponent', () => {
  let fixture: ComponentFixture<BulkResultDefendantPresenceComponent>;
  let component: BulkResultDefendantPresenceComponent;
  let selectedOptionChangeEvents: BulkResultDefendantPresenceOption[];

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

  it('should render the "Is the defendant present?" label', () => {
    expect(fixture.debugElement.nativeElement.textContent).toContain('Is the defendant present?');
  });

  it('should render the three presence options with their full label text', () => {
    const radioButtons = fixture.debugElement.queryAll(By.directive(PdkRadioButtonComponent));

    expect(radioButtons.map(element => element.nativeElement.textContent.trim())).toEqual([
      'In person (if produced from prison, check custody establishment is recorded correctly)',
      'By video link (check custody establishment is recorded correctly)',
      'Not present'
    ]);
  });

  it('should emit selectedOptionChange when an option is selected', () => {
    component.onSelectedOptionChange('NOT_PRESENT');

    expect(selectedOptionChangeEvents).toEqual(['NOT_PRESENT']);
  });
});
