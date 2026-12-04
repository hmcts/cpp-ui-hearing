import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideMockStore } from '@ngrx/store/testing';
import { ResultsSubmittedContainer } from '../results-submitted.container';
import { BulkResultingFeatureState } from '../../state';

describe('ResultsSubmittedContainer', () => {
  it('should confirm the number of cases taken for sharing', () => {
    TestBed.configureTestingModule({
      imports: [ResultsSubmittedContainer],
      providers: [
        provideMockStore({
          initialState: {
            bulkResulting: {
              batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: ['h3'] }
            }
          } as unknown as BulkResultingFeatureState
        })
      ]
    });
    const fixture = TestBed.createComponent(ResultsSubmittedContainer);
    fixture.detectChanges();

    const panel = fixture.debugElement.query(By.css('[data-test-id="resultsSubmittedPanel"]'));
    expect(panel.nativeElement.textContent).toContain('Results submitted');
    expect(panel.nativeElement.textContent).toContain('Sharing results for 2 case(s)');
  });
});
