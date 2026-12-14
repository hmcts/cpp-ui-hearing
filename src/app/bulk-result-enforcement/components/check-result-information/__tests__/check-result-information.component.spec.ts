import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  CheckResultInformationComponent,
  CheckResultInformationGroup
} from '../check-result-information.component';

describe('CheckResultInformationComponent', () => {
  let fixture: ComponentFixture<CheckResultInformationComponent>;

  const keyElements = () => fixture.debugElement.queryAll(By.css('[pdk-summary-list-key]'));
  const valueElements = () => fixture.debugElement.queryAll(By.css('[pdk-summary-list-value]'));
  const groupLabelElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="resultGroupLabel"]'));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CheckResultInformationComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(CheckResultInformationComponent);
  });

  it('should render the Result information heading', () => {
    fixture.detectChanges();

    expect(fixture.debugElement.nativeElement.textContent).toContain('Result information');
  });

  it('should render no rows when no groups are given', () => {
    fixture.detectChanges();

    expect(keyElements().length).toBe(0);
  });

  it('should render a label/value row for each row in a single group, with no group label', () => {
    const groups: CheckResultInformationGroup[] = [
      {
        label: 'Result 1',
        rows: [
          { label: 'Result', value: 'Adjournment (bulk enforcement case)' },
          { label: 'Result details', value: 'Defendant to attend the next hearing' }
        ]
      }
    ];
    fixture.componentRef.setInput('groups', groups);

    fixture.detectChanges();

    expect(groupLabelElements().length).toBe(0);
    expect(keyElements().map(element => element.nativeElement.textContent.trim())).toEqual([
      'Result',
      'Result details'
    ]);
    expect(valueElements().map(element => element.nativeElement.textContent.trim())).toEqual([
      'Adjournment (bulk enforcement case)',
      'Defendant to attend the next hearing'
    ]);
  });

  it('should render each group with its own label when there is more than one group', () => {
    const groups: CheckResultInformationGroup[] = [
      { label: 'Result 1', rows: [{ label: 'Result', value: 'Text' }] },
      { label: 'Result 2', rows: [{ label: 'Result', value: 'Text' }] }
    ];
    fixture.componentRef.setInput('groups', groups);

    fixture.detectChanges();

    expect(groupLabelElements().map(element => element.nativeElement.textContent.trim())).toEqual([
      'Result 1',
      'Result 2'
    ]);
    expect(keyElements().length).toBe(2);
  });
});
