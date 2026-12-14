import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplyShareResultsConfirmationContainer } from '../apply-share-results-confirmation.container';

describe('ApplyShareResultsConfirmationContainer', () => {
  let component: ApplyShareResultsConfirmationContainer;
  let fixture: ComponentFixture<ApplyShareResultsConfirmationContainer>;
  let navigate: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [ApplyShareResultsConfirmationContainer],
      providers: [
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ApplyShareResultsConfirmationContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should navigate to check-result-selection when the back link is used', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..', 'check-result-selection'], {
      relativeTo: expect.anything()
    });
  }));
});
