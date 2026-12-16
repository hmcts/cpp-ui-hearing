import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PdkPanelComponent } from '@cpp/pdk';
import { ResultsSubmittedComponent } from '../results-submitted.component';

describe('ResultsSubmittedComponent', () => {
  let fixture: ComponentFixture<ResultsSubmittedComponent>;
  let component: ResultsSubmittedComponent;
  let resultMoreCasesEvents: void[];

  const panelElement = () => fixture.debugElement.query(By.directive(PdkPanelComponent));

  beforeEach(() => {
    resultMoreCasesEvents = [];

    TestBed.configureTestingModule({
      imports: [ResultsSubmittedComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultsSubmittedComponent);
    component = fixture.componentInstance;
    component.resultMoreCases.subscribe(event => resultMoreCasesEvents.push(event));

    fixture.componentRef.setInput('hearingsCount', 12);
    fixture.componentRef.setInput(
      'summaryMessage',
      "We are sharing the result 'Adjournment (bulk enforcement case)' for 12 cases. This can take several minutes."
    );
    fixture.detectChanges();
  });

  it('should bind the confirmation panel type and title', () => {
    const panel = panelElement();

    expect(panel.componentInstance.type).toBe('confirmation');
    expect(panel.attributes['title']).toBe('Results submitted');
  });

  it('should emit resultMoreCases when onResultMoreCases is called', () => {
    component.onResultMoreCases();

    expect(resultMoreCasesEvents.length).toBe(1);
  });
});
