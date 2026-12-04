import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import {
  CHECK_YOUR_SELECTION_PATH,
  ResultSelectedHearingsContainer
} from '../result-selected-hearings.container';
import { BulkResultingActions, BulkResultingFeatureState } from '../../state';
import { SetSelectedHearingDateAction } from '../../../core/actions';
import { BulkResultEntry, BulkResultingHearing, BulkResultingState } from '../../model';
import { DraftResultPrompt } from '../../../results/results.interfaces';

const hearing = {
  id: '1',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  failedToShare: false,
  defendantName: 'Alan TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court']
} as BulkResultingHearing;

describe('ResultSelectedHearingsContainer', () => {
  let component: ResultSelectedHearingsContainer;
  let fixture: ComponentFixture<ResultSelectedHearingsContainer>;
  let navigate: jest.Mock;

  const buildState = (overrides: Partial<BulkResultingState>) => {
    const hearings = overrides.hearings ?? [];
    return {
      bulkResulting: {
        filterOptions: { courtSession: 'ANY', hearingDate: '2024-08-13' },
        hearings,
        hearingsById: hearings.reduce<Record<string, BulkResultingHearing>>((byId, h) => {
          byId[h.id] = h;
          return byId;
        }, {}),
        selectedHearingIds: [],
        hasSearched: false,
        resultDefinitions: [],
        resultDefinitionsStatus: 'idle',
        results: [],
        ...overrides
      }
    } as unknown as BulkResultingFeatureState;
  };

  const setup = (initialState: BulkResultingFeatureState) => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [ResultSelectedHearingsContainer],
      providers: [
        provideMockStore({ initialState }),
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultSelectedHearingsContainer);
    TestBed.inject(MockStore);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));
    expect(component).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  }));

  it('should show only the hearings that are selected, grouped into sections', waitForAsync(() => {
    setup(
      buildState({
        hearings: [hearing, { ...hearing, id: '2' }],
        selectedHearingIds: ['1']
      })
    );

    let sections: unknown[] = [];
    component.vm$.subscribe(vm => (sections = vm.sections));

    expect(sections).toEqual([
      {
        key: `${hearing.hearingDate}|${hearing.courtRoomId}|0`,
        hearingDate: hearing.hearingDate,
        courtRoomName: hearing.courtRoomName,
        failedToShare: false,
        hearings: [hearing]
      }
    ]);
  }));

  it('should give one section per courtroom whatever order the hearings were selected in', waitForAsync(() => {
    const room2 = { ...hearing, id: '2', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' };
    const room1Again = { ...hearing, id: '3' };
    const failedA = { ...hearing, id: '4', failedToShare: true };
    const failedB = { ...room2, id: '5', failedToShare: true };
    setup(
      buildState({
        hearings: [hearing, room2, room1Again, failedA, failedB],
        selectedHearingIds: ['1', '4', '2', '5', '3']
      })
    );

    let sections: { failedToShare: boolean; courtRoomName?: string; hearings: { id: string }[] }[] =
      [];
    component.vm$.subscribe(vm => (sections = vm.sections));

    expect(
      sections.map(section => ({
        failed: section.failedToShare,
        room: section.courtRoomName,
        ids: section.hearings.map(h => h.id)
      }))
    ).toEqual([
      { failed: true, room: 'Courtroom 1', ids: ['4', '5'] },
      { failed: false, room: 'Courtroom 1', ids: ['1', '3'] },
      { failed: false, room: 'Courtroom 2', ids: ['2'] }
    ]);
  }));

  it('should dispatch setHearingsSelection with selected false when removing a hearing', waitForAsync(() => {
    setup(
      buildState({ hearings: [hearing, { ...hearing, id: '2' }], selectedHearingIds: ['1', '2'] })
    );
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onRemoveHearing('1');

    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
    // other cases remain, so the user stays on this screen
    expect(navigate).not.toHaveBeenCalled();
  }));

  it('should go back to search when the last case is removed (CRA-397 AC2)', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onRemoveHearing('1');
    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
    expect(navigate).not.toHaveBeenCalled();

    store.setState(buildState({ hearings: [hearing], selectedHearingIds: [] }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));

  it('should go back to search when a new search clears the selection after moving on', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));
    const store = TestBed.inject(MockStore);

    store.setState(
      buildState({
        filterOptions: { courtSession: 'ANY', hearingDate: '2024-08-12' },
        hearings: [],
        selectedHearingIds: []
      })
    );

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));

  it('should show a Remove link for each selected case with the search columns', waitForAsync(() => {
    setup(
      buildState({
        hearings: [hearing, { ...hearing, id: '2' }],
        selectedHearingIds: ['1', '2']
      })
    );

    const headers = fixture.debugElement
      .queryAll(By.css('[data-test-id="resultSelectedHearingsTable"] th'))
      .map(th => th.nativeElement.textContent.trim());
    expect(headers).toEqual([
      'Business type',
      'Defendant name',
      'Date of birth',
      'Account number',
      'URN',
      'Offence',
      'Actions'
    ]);
    expect(fixture.debugElement.queryAll(By.css('[data-test-id="removeHearingLink"]')).length).toBe(
      2
    );
  }));

  it('should show the business type description from reference data, not its code', waitForAsync(() => {
    setup({
      ...buildState({
        hearings: [
          { ...hearing, businessType: 'ENF' },
          { ...hearing, id: '2', businessType: 'UNKNOWN' }
        ],
        selectedHearingIds: ['1', '2']
      }),
      referenceData: {
        rotaBusinessTypes: [{ typeCode: 'ENF', typeDescription: 'Enforcement - ad hoc (manual)' }]
      }
    } as unknown as BulkResultingFeatureState);

    const businessTypes = fixture.debugElement
      .queryAll(By.css('[data-test-id="resultSelectedHearingRow"]'))
      .map(row => row.query(By.css('td')).nativeElement.textContent.trim());
    expect(businessTypes).toEqual(['Enforcement - ad hoc (manual)', 'UNKNOWN']);
  }));

  it('should move back a page when the cases on the last page are removed', waitForAsync(() => {
    const hearings = Array.from({ length: 11 }, (_, i) => ({ ...hearing, id: `${i + 1}` }));
    setup(buildState({ hearings, selectedHearingIds: hearings.map(h => h.id) }));
    const store = TestBed.inject(MockStore);
    component.onPageChange(2);

    store.setState(
      buildState({ hearings, selectedHearingIds: hearings.slice(0, 10).map(h => h.id) })
    );

    let page = 0;
    component.vm$.subscribe(vm => (page = vm.currentPage));
    expect(page).toBe(1);
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));

  describe('result information', () => {
    const resultEntry = (id: string, status: BulkResultEntry['status']): BulkResultEntry => ({
      id,
      shortCode: 'WDN',
      label: 'Warrant withdrawn',
      status,
      parsedResult: null,
      resultPrompts: [],
      errorMessage: status === 'failed' ? 'cannot use' : null
    });
    const continueButton = () =>
      fixture.debugElement.query(By.css('[data-test-id="continueButton"]'))
        .nativeElement as HTMLButtonElement;
    const selectedState = (overrides: Partial<BulkResultingState> = {}) =>
      buildState({ hearings: [hearing], selectedHearingIds: ['1'], ...overrides });

    it('should read the results that can be applied for the searched hearing date', waitForAsync(() => {
      setup(selectedState());
      const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');

      component.ngOnInit();

      expect(dispatchSpy).toHaveBeenCalledWith(
        BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' })
      );
    }));

    it('should not read the result definitions again when they are loaded for the hearing date', waitForAsync(() => {
      setup(
        selectedState({ resultDefinitionsStatus: 'loaded', resultDefinitionsDate: '2024-08-13' })
      );
      const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');

      component.ngOnInit();

      expect(dispatchSpy).not.toHaveBeenCalledWith(
        BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' })
      );
    }));

    it.each([
      [
        'they failed to load',
        { resultDefinitionsStatus: 'failed', resultDefinitionsDate: '2024-08-13' }
      ],
      [
        'they are for another date',
        { resultDefinitionsStatus: 'loaded', resultDefinitionsDate: '2024-08-12' }
      ]
    ] as [string, Partial<BulkResultingState>][])(
      'should read the result definitions again when %s',
      (_, overrides) => {
        setup(selectedState(overrides));
        const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');

        component.ngOnInit();

        expect(dispatchSpy).toHaveBeenCalledWith(
          BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' })
        );
      }
    );

    it('should check future dates against the hearing date, and give the earlier date back on leaving', waitForAsync(() => {
      setup({
        ...selectedState(),
        hearings: { selectedHearingDate: '2024-01-02' }
      } as unknown as BulkResultingFeatureState);
      const store = TestBed.inject(MockStore);
      const dispatchSpy = jest.spyOn(store, 'dispatch');

      component.ngOnInit();
      expect(dispatchSpy).toHaveBeenCalledWith(new SetSelectedHearingDateAction('2024-08-13'));

      store.setState({
        ...selectedState(),
        hearings: { selectedHearingDate: '2024-08-13' }
      } as unknown as BulkResultingFeatureState);
      dispatchSpy.mockClear();
      fixture.destroy();

      expect(dispatchSpy).toHaveBeenCalledWith(new SetSelectedHearingDateAction('2024-01-02'));
    }));

    it('should leave the hearing date alone on leaving when another screen has changed it', waitForAsync(() => {
      setup(selectedState());
      const store = TestBed.inject(MockStore);
      store.setState({
        ...selectedState(),
        hearings: { selectedHearingDate: '2024-09-01' }
      } as unknown as BulkResultingFeatureState);
      const dispatchSpy = jest.spyOn(store, 'dispatch');

      fixture.destroy();

      expect(dispatchSpy).not.toHaveBeenCalled();
    }));

    it('should show an empty Select result field and a disabled Continue before any result', waitForAsync(() => {
      setup(selectedState());

      expect(fixture.debugElement.query(By.css('bulk-result-select'))).toBeTruthy();
      expect(
        fixture.debugElement.query(By.css('[data-test-id="addAnotherResultButton"]'))
      ).toBeNull();
      expect(continueButton().disabled).toBe(true);
    }));

    it('should add the chosen result for the hearing date and close the Select result field', waitForAsync(() => {
      setup(selectedState());
      const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');
      component.addingResult = true;
      const resultDefinition = { id: 'd1', shortCode: 'WDN', label: 'Warrant withdrawn' };

      component.onSelectResult(resultDefinition, '2024-08-13');

      expect(component.addingResult).toBe(false);
      expect(dispatchSpy).toHaveBeenCalledWith(
        BulkResultingActions.addBulkResult({
          resultId: component.focusResultId,
          resultDefinition,
          orderedDate: '2024-08-13'
        })
      );
      expect(component.focusResultId).toEqual(expect.any(String));
    }));

    it('should enable Continue once every result is saved, and go to Check your selection', waitForAsync(() => {
      setup(selectedState({ results: [resultEntry('r1', 'saved')] }));

      expect(continueButton().disabled).toBe(false);
      expect(fixture.debugElement.query(By.css('bulk-result-select'))).toBeNull();

      continueButton().click();

      expect(navigate).toHaveBeenCalledWith(CHECK_YOUR_SELECTION_PATH, {
        relativeTo: expect.anything()
      });
    }));

    it('should keep Continue disabled while an added result is not saved', waitForAsync(() => {
      setup(selectedState({ results: [resultEntry('r1', 'saved'), resultEntry('r2', 'failed')] }));

      expect(continueButton().disabled).toBe(true);
      component.onContinue(false);
      expect(navigate).not.toHaveBeenCalled();
    }));

    it('should open another Select result field with Add another result (CRA-397 AC1)', waitForAsync(() => {
      setup(selectedState({ results: [resultEntry('r1', 'saved')] }));

      fixture.debugElement
        .query(By.css('[data-test-id="addAnotherResultButton"]'))
        .nativeElement.click();
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('bulk-result-select'))).toBeTruthy();
      expect(fixture.debugElement.queryAll(By.css('bulk-result-entry')).length).toBe(1);
    }));

    it('should save, change and delete a result through the store', waitForAsync(() => {
      setup(selectedState({ results: [resultEntry('r1', 'unsaved')] }));
      const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');
      const resultPrompts = [{ promptRef: 'p', value: 'v' } as DraftResultPrompt];

      component.onSaveResultPrompts('r1', resultPrompts);
      component.onEditResult('r1');
      component.onDeleteResult('r1');

      expect(dispatchSpy.mock.calls.map(([action]) => action)).toEqual([
        BulkResultingActions.saveBulkResultPrompts({ resultId: 'r1', resultPrompts }),
        BulkResultingActions.editBulkResult({ resultId: 'r1' }),
        BulkResultingActions.deleteBulkResult({ resultId: 'r1' })
      ]);
    }));

    it('should lock the cases and results while they are being shared', waitForAsync(() => {
      const withPrompts: BulkResultEntry = {
        ...resultEntry('r1', 'saved'),
        parsedResult: { promptChoices: [{}] } as unknown as BulkResultEntry['parsedResult'],
        resultPrompts: [{ promptRef: 'p', label: 'Reason', value: 'v' } as DraftResultPrompt]
      };
      setup(
        selectedState({
          results: [withPrompts],
          submitStatus: 'submitting',
          pendingBatch: {
            submission: { bulkId: 'bulk-1', hearingIds: ['1'] },
            results: []
          } as unknown as BulkResultingState['pendingBatch']
        })
      );
      const dispatchSpy = jest.spyOn(TestBed.inject(MockStore), 'dispatch');
      const byTestId = (testId: string) =>
        fixture.debugElement.query(By.css(`[data-test-id="${testId}"]`));

      expect(byTestId('submittingMessage').nativeElement.getAttribute('role')).toBe('status');
      expect(byTestId('submittingMessage').nativeElement.textContent.trim()).toBe(
        'Sharing the results'
      );
      expect(byTestId('removeHearingLink')).toBeNull();
      expect(byTestId('changeBulkResultLink')).toBeNull();
      expect(byTestId('deleteBulkResultButton').nativeElement.disabled).toBe(true);
      expect(byTestId('addAnotherResultButton').nativeElement.disabled).toBe(true);
      expect(continueButton().disabled).toBe(true);

      byTestId('deleteBulkResultButton').nativeElement.click();
      byTestId('addAnotherResultButton').nativeElement.click();
      continueButton().click();
      fixture.detectChanges();

      expect(dispatchSpy).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      expect(fixture.debugElement.query(By.css('bulk-result-select'))).toBeNull();
    }));

    it('should show the prompt errors of each result and drop them once saved or deleted', waitForAsync(() => {
      setup(selectedState());
      const error = { id: 'courthouse', message: 'Select a courthouse' };

      component.onResultErrors('r1', [error]);
      component.onResultErrors('r2', [{ ...error, id: 'reason' }]);
      expect(component.validationErrors.map(e => e.id)).toEqual(['courthouse', 'reason']);

      component.onSaveResultPrompts('r1', []);
      expect(component.validationErrors.map(e => e.id)).toEqual(['reason']);

      component.onDeleteResult('r2');
      expect(component.validationErrors).toEqual([]);
    }));
  });

  // the control the user activated is removed, so the focus is moved to what replaces it
  describe('focus', () => {
    const second = { ...hearing, id: '2', defendantName: 'Bea TESTENFTWO' } as BulkResultingHearing;
    const third = {
      ...hearing,
      id: '3',
      defendantName: 'Cal TESTENFTHREE'
    } as BulkResultingHearing;
    const savedResult = (id: string): BulkResultEntry => ({
      id,
      shortCode: id.toUpperCase(),
      label: `Result ${id}`,
      status: 'saved',
      parsedResult: null,
      resultPrompts: [],
      errorMessage: null
    });
    const state = (overrides: Partial<BulkResultingState>) =>
      buildState({
        hearings: [hearing, second, third],
        selectedHearingIds: ['1', '2', '3'],
        resultDefinitions: [{ id: 'd1', shortCode: 'WDN', label: 'Warrant withdrawn' }],
        resultDefinitionsStatus: 'loaded',
        ...overrides
      });
    const removeLink = (hearingId: string): HTMLElement =>
      fixture.debugElement.query(By.css(`[data-hearing-id="${hearingId}"]`)).nativeElement;
    const resultHeadings = (): HTMLElement[] =>
      fixture.debugElement
        .queryAll(By.css('[data-test-id="bulkResultLabel"]'))
        .map(heading => heading.nativeElement);
    const deleteButtons = (): HTMLElement[] =>
      fixture.debugElement
        .queryAll(By.css('[data-test-id="deleteBulkResultButton"]'))
        .map(button => button.nativeElement);
    const pickerField = (): HTMLElement =>
      fixture.debugElement.query(By.css('[data-test-id="bulkResultSelect"] input')).nativeElement;
    // a key press on a focused link or button is delivered as a click
    const activate = (control: HTMLElement) => {
      control.focus();
      control.click();
    };
    const answer = (overrides: Partial<BulkResultingState>) => {
      TestBed.inject(MockStore).setState(state(overrides));
      fixture.detectChanges();
    };

    it('should move the focus to the Select result field opened by Add another result', () => {
      setup(state({ results: [savedResult('r1')] }));

      activate(
        fixture.debugElement.query(By.css('[data-test-id="addAnotherResultButton"]')).nativeElement
      );
      fixture.detectChanges();

      expect(document.activeElement).toBe(pickerField());
    });

    it('should not take the focus for the Select result field shown when the screen opens', () => {
      setup(state({}));

      expect(document.activeElement).not.toBe(pickerField());
    });

    it('should move the focus to the next case after one is removed', () => {
      setup(state({}));

      activate(removeLink('1'));
      answer({ selectedHearingIds: ['2', '3'] });

      expect(document.activeElement).toBe(removeLink('2'));
    });

    it('should move the focus to the case before when the last one in the list is removed', () => {
      setup(state({}));

      activate(removeLink('3'));
      answer({ selectedHearingIds: ['1', '2'] });

      expect(document.activeElement).toBe(removeLink('2'));
    });

    it('should wait for the case to leave the list before moving the focus', () => {
      setup(state({}));

      activate(removeLink('2'));
      fixture.detectChanges();
      expect(document.activeElement).toBe(removeLink('2'));

      answer({ selectedHearingIds: ['1', '3'] });
      expect(document.activeElement).toBe(removeLink('3'));
    });

    it('should move the focus to the next result after one is deleted', () => {
      setup(state({ results: [savedResult('r1'), savedResult('r2'), savedResult('r3')] }));

      activate(deleteButtons()[1]);
      answer({ results: [savedResult('r1'), savedResult('r3')] });

      expect(document.activeElement).toBe(resultHeadings()[1]);
      expect(resultHeadings()[1].textContent).toContain('Result r3');
    });

    it('should move the focus to the result before when the last result is deleted', () => {
      setup(state({ results: [savedResult('r1'), savedResult('r2')] }));

      activate(deleteButtons()[1]);
      answer({ results: [savedResult('r1')] });

      expect(document.activeElement).toBe(resultHeadings()[0]);
    });

    it('should move the focus to the Select result field when the only result is deleted', () => {
      setup(state({ results: [savedResult('r1')] }));

      activate(deleteButtons()[0]);
      answer({ results: [] });

      expect(document.activeElement).toBe(pickerField());
    });
  });
});
