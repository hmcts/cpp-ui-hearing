import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ApplyShareResultsConfirmationComponent } from '../apply-share-results-confirmation.component';

describe('ApplyShareResultsConfirmationComponent', () => {
  let fixture: ComponentFixture<ApplyShareResultsConfirmationComponent>;
  let component: ApplyShareResultsConfirmationComponent;
  let continueAndShareResultsEvents: void[];
  let backEvents: void[];

  const continueButton = () =>
    fixture.debugElement.query(By.css('[data-test-id="continueAndShareResults"]'));
  const backLink = () => fixture.debugElement.query(By.css('[data-test-id="backLink"]'));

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

  it('should render the confirmation heading', () => {
    expect(fixture.debugElement.query(By.css('h1'))).toBeTruthy();
  });

  it('should render the supporting body paragraphs', () => {
    expect(fixture.debugElement.queryAll(By.css('p')).length).toBe(2);
  });

  it('should render the continue button and back link', () => {
    expect(continueButton()).toBeTruthy();
    expect(backLink()).toBeTruthy();
  });

  it('should emit continueAndShareResults when onContinueAndShareResults is called', () => {
    component.onContinueAndShareResults();

    expect(continueAndShareResultsEvents.length).toBe(1);
  });

  it('should emit back when onBack is called', () => {
    component.onBack();

    expect(backEvents.length).toBe(1);
  });

  it('should not disable the continue button by default', () => {
    expect(continueButton().properties['disabled']).toBe(false);
  });

  it('should disable the continue button when disabled is true', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    expect(continueButton().properties['disabled']).toBe(true);
  });
});
