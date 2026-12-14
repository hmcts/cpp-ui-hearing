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

  it('should render the confirmation question as the page heading', () => {
    expect(fixture.debugElement.nativeElement.textContent).toContain(
      'Do you want to apply and share results to the selected cases?'
    );
  });

  it('should render the supporting body text', () => {
    const text = fixture.debugElement.nativeElement.textContent;

    expect(text).toContain('This will apply and share the results for all the selected cases.');
    expect(text).toContain(
      'Future amendments will have to be done by accessing individual case(s).'
    );
  });

  it('should emit continueAndShareResults when the continue button is clicked', () => {
    continueButton().nativeElement.click();

    expect(continueAndShareResultsEvents.length).toBe(1);
  });

  it('should emit back when the back link is clicked', () => {
    backLink().nativeElement.click();

    expect(backEvents.length).toBe(1);
  });
});
