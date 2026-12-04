import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { provideTranslateService } from '@ngx-translate/core';
import {
  CheckYourSelectionContainer,
  RESULTS_SCREEN_PATH,
  SHARE_RESULTS_WARNING_PATH
} from '../check-your-selection.container';
import { BulkResultingActions, BulkResultingFeatureState } from '../../state';
import { AttendanceTypeEnum } from '../../../core/model/defendants-attendance';
import { BulkParsedResult, BulkResultEntry, BulkResultingState } from '../../model';
import { DraftResultPrompt } from '../../../results/results.interfaces';

const prompt: DraftResultPrompt = {
  type: 'TXT',
  promptId: 'p1',
  promptRef: 'reasonForWithdrawal',
  label: 'Reason for withdrawal',
  value: 'Paid in full'
};

const withPrompts: BulkResultEntry = {
  id: 'r1',
  shortCode: 'WDN',
  label: 'Warrant withdrawn',
  status: 'saved',
  parsedResult: {
    promptChoices: [{ code: 'p1', promptRef: 'reasonForWithdrawal', type: 'TXT' }]
  } as unknown as BulkParsedResult,
  resultPrompts: [prompt],
  errorMessage: null
};

const withoutPrompts: BulkResultEntry = {
  id: 'r2',
  shortCode: 'ACNOTE',
  label: 'Accounts note',
  status: 'saved',
  parsedResult: { promptChoices: [] } as unknown as BulkParsedResult,
  resultPrompts: [],
  errorMessage: null
};

describe('CheckYourSelectionContainer', () => {
  let fixture: ComponentFixture<CheckYourSelectionContainer>;
  let component: CheckYourSelectionContainer;
  let store: MockStore;
  let navigate: jest.Mock;
  const route = {};

  const setup = (overrides: Partial<BulkResultingState> = {}) => {
    navigate = jest.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [CheckYourSelectionContainer],
      providers: [
        provideTranslateService(),
        provideMockStore({
          initialState: {
            bulkResulting: {
              selectedHearingIds: ['h1', 'h2', 'h3'],
              results: [withPrompts, withoutPrompts],
              attendanceType: AttendanceTypeEnum.NOT_PRESENT,
              ...overrides
            }
          } as unknown as BulkResultingFeatureState
        }),
        { provide: ActivatedRoute, useValue: route },
        { provide: Router, useValue: { navigate } }
      ]
    });
    fixture = TestBed.createComponent(CheckYourSelectionContainer);
    component = fixture.componentInstance;
    store = TestBed.inject(MockStore);
    jest.spyOn(store, 'dispatch');
    fixture.detectChanges();
  };

  const byTestId = (testId: string) =>
    fixture.debugElement.query(By.css(`[data-test-id="${testId}"]`));
  const text = (testId: string) => byTestId(testId)?.nativeElement.textContent.trim();

  it('should give the number of selected cases the results apply to', () => {
    setup();
    expect(text('selectedCasesMessage')).toBe('These results will be applied to 3 selected cases');
  });

  it('should give one selected case in the singular', () => {
    setup({ selectedHearingIds: ['h1'] });
    expect(text('selectedCasesMessage')).toBe('These results will be applied to 1 selected case');
  });

  it('should show each result with its details, and no Change link', () => {
    setup();
    const rows = fixture.debugElement.queryAll(By.css('[data-test-id="checkResultRow"]'));
    expect(rows.map(row => row.query(By.css('dt')).nativeElement.textContent.trim())).toEqual([
      'Warrant withdrawn (WDN)',
      'Accounts note (ACNOTE)'
    ]);
    expect(rows[0].nativeElement.textContent).toContain('Reason for withdrawal');
    expect(rows[0].nativeElement.textContent).toContain('Paid in full');
    expect(
      rows[1].query(By.css('[data-test-id="checkResultNoDetails"]')).nativeElement.textContent
    ).toContain('No details to enter');
    expect(fixture.nativeElement.textContent).not.toContain('Change');
  });

  it('should not list the selected cases', () => {
    setup();
    expect(fixture.debugElement.query(By.css('table'))).toBeNull();
  });

  it('should select Not present by default', async () => {
    setup();
    await fixture.whenStable();
    fixture.detectChanges();
    const checked = fixture.debugElement.query(By.css('input[type="radio"]:checked'));
    expect(checked.nativeElement.value).toBe('NOT_PRESENT');
    expect(
      fixture.debugElement
        .queryAll(By.css('input[type="radio"]'))
        .map(radio => radio.nativeElement.value)
    ).toEqual(['IN_PERSON', 'BY_VIDEO', 'NOT_PRESENT']);
  });

  it('should show the attendance chosen earlier when coming back', async () => {
    setup({ attendanceType: AttendanceTypeEnum.BY_VIDEO });
    await fixture.whenStable();
    fixture.detectChanges();
    const checked = fixture.debugElement.query(By.css('input[type="radio"]:checked'));
    expect(checked.nativeElement.value).toBe('BY_VIDEO');
  });

  it('should keep the attendance chosen', () => {
    setup();
    const inPerson = fixture.debugElement.query(By.css('input[type="radio"][value="IN_PERSON"]'));
    inPerson.nativeElement.click();
    expect(store.dispatch).toHaveBeenCalledWith(
      BulkResultingActions.setBulkAttendanceType({ attendanceType: AttendanceTypeEnum.IN_PERSON })
    );
  });

  it('should go to the warning screen on Save and share', () => {
    setup();
    const button = byTestId('saveAndShareButton');
    expect(button.nativeElement.textContent.trim()).toBe('Save and share');
    button.nativeElement.click();
    expect(navigate).toHaveBeenCalledWith(SHARE_RESULTS_WARNING_PATH, { relativeTo: route });
    expect(SHARE_RESULTS_WARNING_PATH).toEqual(['..', 'warning']);
  });

  it('should go back to the results screen, changing nothing', () => {
    setup();
    byTestId('backLink').nativeElement.click();
    expect(navigate).toHaveBeenCalledWith(RESULTS_SCREEN_PATH, { relativeTo: route });
    expect(RESULTS_SCREEN_PATH).toEqual(['..', 'result-selected-hearings']);
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('should lock the attendance and Save and share while the results are being shared', async () => {
    setup({
      attendanceType: AttendanceTypeEnum.BY_VIDEO,
      submitStatus: 'submitting',
      pendingBatch: {
        submission: { bulkId: 'bulk-1', hearingIds: ['h1', 'h2', 'h3'] },
        results: []
      } as unknown as BulkResultingState['pendingBatch']
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(byTestId('submittingMessage').nativeElement.getAttribute('role')).toBe('status');
    expect(text('submittingMessage')).toBe('Sharing the results');
    const radios = fixture.debugElement
      .queryAll(By.css('input[type="radio"]'))
      .map(radio => radio.nativeElement as HTMLInputElement);
    expect(radios.every(radio => radio.disabled)).toBe(true);
    const button = byTestId('saveAndShareButton').nativeElement as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    component.onAttendanceTypeChange(AttendanceTypeEnum.IN_PERSON, true);
    button.click();

    expect(store.dispatch).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(
      fixture.debugElement.query(By.css('input[type="radio"]:checked')).nativeElement.value
    ).toBe('BY_VIDEO');
  });

  it('should create', () => {
    setup();
    expect(component).toBeTruthy();
  });
});
