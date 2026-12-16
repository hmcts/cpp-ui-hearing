import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApplyShareResultsConfirmationComponent } from '../apply-share-results-confirmation.component';

describe('ApplyShareResultsConfirmationComponent', () => {
  let fixture: ComponentFixture<ApplyShareResultsConfirmationComponent>;
  let component: ApplyShareResultsConfirmationComponent;
  let continueAndShareResultsEvents: void[];
  let backEvents: void[];

  beforeEach(() => {
    continueAndShareResultsEvents = [];
    backEvents = [];

    TestBed.configureTestingModule({
      imports: [ApplyShareResultsConfirmationComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ApplyShareResultsConfirmationComponent);
    component = fixture.componentInstance;
    component.continueAndShareResults.subscribe(event => continueAndShareResultsEvents.push(event));
    component.back.subscribe(event => backEvents.push(event));
    fixture.detectChanges();
  });

  it('should emit continueAndShareResults when onContinueAndShareResults is called', () => {
    component.onContinueAndShareResults();

    expect(continueAndShareResultsEvents.length).toBe(1);
  });

  it('should emit back when onBack is called', () => {
    component.onBack();

    expect(backEvents.length).toBe(1);
  });
});
