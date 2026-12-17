import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SchedulingService } from '@cpp/scheduling';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import {
  BooleanPromptChoice,
  ChildResultDefinition,
  DraftResultPrompt,
  ResolvedParsedResult,
  UnresolvedParsedResult
} from '../../../results/results.interfaces';
import { ResultSelectedHearingsContainer } from '../result-selected-hearings.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementHearing, BulkResultEnforcementHearingGroup } from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

function buildPromptChoice(promptRef: string, label: string): BooleanPromptChoice {
  return {
    type: 'BOOLEAN',
    code: promptRef,
    label,
    promptRef,
    promptOrder: 1,
    required: true
  };
}

function buildDraftResultPrompt(promptRef: string, label: string): DraftResultPrompt {
  return {
    type: 'BOOLEAN',
    promptId: `id-${promptRef}`,
    promptRef,
    label,
    value: true
  };
}

function buildResolvedResult(
  shortCode: string,
  label: string,
  promptChoices: BooleanPromptChoice[] = [],
  resolvedResultPrompts: DraftResultPrompt[] = [],
  childResultDefinitions: ChildResultDefinition[] = []
): ResolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText: shortCode,
    resultDefinitionId: `id-${shortCode}`,
    label,
    shortCode,
    resultLevel: 'C',
    excludedFromResults: false,
    promptChoices,
    conditionalMandatory: false,
    unresolvedParts: [],
    resolvedResultPrompts,
    childResultDefinitions
  };
}

function buildChildResultDefinition(shortCode: string, label: string): ChildResultDefinition {
  return {
    code: `code-${shortCode}`,
    shortCode,
    label,
    ruleType: 'mandatory',
    excludedFromResults: false
  };
}

function buildUnresolvedResult(originalText: string): UnresolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText,
    unresolvedParts: []
  };
}

function toGroups(hearings: BulkResultEnforcementHearing[]): BulkResultEnforcementHearingGroup[] {
  return hearings.map(hearing => ({
    courtRoomId: hearing.courtRoomId,
    courtRoomName: hearing.courtRoomName,
    hearingDate: hearing.hearingDate,
    hearings: [
      {
        hearingId: hearing.id,
        cases: [{ caseId: hearing.caseId }],
        hearingType: hearing.hearingType,
        businessType: hearing.businessType,
        defendantName: hearing.defendantName,
        firstName: hearing.firstName,
        lastName: hearing.lastName,
        organisationName: hearing.organisationName,
        dateOfBirth: hearing.dateOfBirth,
        accountNumber: hearing.accountNumber,
        urn: hearing.urn,
        offenceTitles: hearing.offences,
        failedToShare: hearing.failedToShare
      }
    ]
  }));
}

const hearing = {
  id: '1',
  caseId: '',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  hearingType: 'First hearing',
  defendantName: 'Alan TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court']
} as BulkResultEnforcementHearing;

describe('ResultSelectedHearingsContainer', () => {
  let component: ResultSelectedHearingsContainer;
  let fixture: ComponentFixture<ResultSelectedHearingsContainer>;
  let navigate: jest.Mock;
  let getHearings: jest.Mock;
  let getBulkResultEnforcemenrtResultDefinitions: jest.Mock;
  let fetchParsedResultDefinition: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    getHearings = jest
      .fn()
      .mockReturnValue(of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 }));
    getBulkResultEnforcemenrtResultDefinitions = jest
      .fn()
      .mockReturnValue(of({ resultDefinitions: [] }));
    fetchParsedResultDefinition = jest.fn();

    TestBed.configureTestingModule({
      imports: [ResultSelectedHearingsContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getHearings,
            getBulkResultEnforcemenrtResultDefinitions,
            getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 }))
          }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultSelectedHearingsContainer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup();
    expect(component).toBeTruthy();
  }));

  it('should show only the hearings that are selected, grouped into sections', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({
        groups: toGroups([hearing, { ...hearing, id: '2' }]),
        totalPages: 1,
        totalMatched: 2,
        inFlightCount: 0
      })
    );
    component.store.search({ filterOptions: {} });
    component.store.setHearingsSelection(['1'], true, 100);
    fixture.detectChanges();

    expect(component.sections()).toEqual([
      {
        key: `${hearing.hearingDate}|${hearing.courtRoomId}`,
        hearingDate: hearing.hearingDate,
        courtRoomName: hearing.courtRoomName,
        judiciary: hearing.judiciary,
        failedToShare: false,
        hearings: [hearing]
      }
    ]);
  }));

  it('should dispatch setHearingsSelection with selected false when removing a hearing', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );
    component.store.search({ filterOptions: {} });
    component.store.setHearingsSelection(['1'], true, 100);

    component.onRemoveHearing('1');

    expect(component.store.selectedHearingIds()).toEqual([]);
  }));

  it('should expose the result definitions loaded into the store as select options', waitForAsync(() => {
    setup();
    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [{ id: 'id-text', label: 'Text', shortCode: 'TEXT' }] })
    );
    component.store.loadResultDefinitions('2028-10-10').subscribe();

    expect(component.resultOptions()).toEqual([{ value: 'TEXT', label: 'Text' }]);
  }));

  it('should start with a single empty result row and Continue disabled', waitForAsync(() => {
    setup();

    expect(component.results()).toHaveLength(1);
    expect(component.results()[0].shortCode).toBeNull();
    expect(component.canContinue()).toBe(false);
  }));

  it('should call the parser service and resolve the label of a selected result', waitForAsync(() => {
    setup();
    component.store.search({ filterOptions: { hearingDate: '2024-08-13' } });
    const id = component.results()[0].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildResolvedResult('TEXT', 'Text')));

    component.onSelectResult(id, 'TEXT');

    expect(fetchParsedResultDefinition).toHaveBeenCalledWith(
      expect.objectContaining({ shortCode: 'TEXT', orderedDate: '2024-08-13' }),
      'MAGISTRATES'
    );
    expect(component.results()[0].shortCode).toBe('TEXT');
    expect(component.results()[0].resolvedResultLabel).toBe('Text');
    expect(component.canContinue()).toBe(true);
  }));

  it('should expose the promptChoices and resultPrompts from a resolved result', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    fetchParsedResultDefinition.mockReturnValue(
      of(buildResolvedResult('TEXT', 'Text', promptChoices, resultPrompts))
    );

    component.onSelectResult(id, 'TEXT');

    expect(component.results()[0].promptChoices).toEqual(promptChoices);
    expect(component.results()[0].resultPrompts).toEqual(resultPrompts);
  }));

  it('should report no resolved label when the parser service cannot match the selected result', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildUnresolvedResult('UNKNOWN')));

    component.onSelectResult(id, 'UNKNOWN');

    expect(component.results()[0].shortCode).toBe('UNKNOWN');
    expect(component.results()[0].resolvedResultLabel).toBeNull();
  }));

  it('should expose the parser service error when resolving the selected result fails', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    fetchParsedResultDefinition.mockReturnValue(throwError(() => new Error('parse failed')));

    component.onSelectResult(id, 'TEXT');

    expect(component.results()[0].resolveResultError).toBe('parse failed');
  }));

  it('should add a new empty result row when adding another result, keeping the first', waitForAsync(() => {
    setup();
    const firstId = component.results()[0].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildResolvedResult('TEXT', 'Text')));
    component.onSelectResult(firstId, 'TEXT');

    component.onAddAnotherResult();

    expect(component.results()).toHaveLength(2);
    expect(component.results()[0].id).toBe(firstId);
    expect(component.results()[0].shortCode).toBe('TEXT');
    expect(component.results()[1].shortCode).toBeNull();
  }));

  it('should delete only the targeted result, keeping the others', waitForAsync(() => {
    setup();
    const firstId = component.results()[0].id;
    component.onAddAnotherResult();
    const secondId = component.results()[1].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildResolvedResult('TEXT', 'Text')));
    component.onSelectResult(secondId, 'TEXT');

    component.onDeleteResult(firstId);

    expect(component.results()).toHaveLength(1);
    expect(component.results()[0].id).toBe(secondId);
    expect(component.results()[0].shortCode).toBe('TEXT');
  }));

  it('should reset the field to empty and disable Continue when deleting the only result', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildResolvedResult('TEXT', 'Text')));
    component.onSelectResult(id, 'TEXT');
    expect(component.canContinue()).toBe(true);

    component.onDeleteResult(id);

    expect(component.results()).toHaveLength(1);
    expect(component.results()[0].shortCode).toBeNull();
    expect(component.canContinue()).toBe(false);
  }));

  it('should store the captured result prompts for each row when onContinue is called', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

    component.onContinue([{ id, resultPrompts, children: [] }]);

    expect(component.results()[0].enteredResultPrompts).toEqual(resultPrompts);
  }));

  it('should navigate to check-result when onContinue is called', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;

    component.onContinue([{ id, resultPrompts: [], children: [] }]);

    expect(navigate).toHaveBeenCalledWith(['..', 'check-result-selection'], {
      relativeTo: expect.anything()
    });
  }));

  it('should store captured child result prompts against the nested path when onContinue is called', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    fetchParsedResultDefinition
      .mockReturnValueOnce(
        of(
          buildResolvedResult(
            'AECB',
            'Adjournment (bulk enforcement case)',
            [],
            [],
            [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
          )
        )
      )
      .mockReturnValueOnce(of(buildResolvedResult('nhmc', "Next hearing in magistrates' court")));
    component.onSelectResult(id, 'AECB');
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    const childResultPrompts = [buildDraftResultPrompt('ref-2', 'Child prompt')];

    component.onContinue([
      { id, resultPrompts, children: [{ path: ['nhmc'], resultPrompts: childResultPrompts }] }
    ]);

    expect(component.results()[0].enteredResultPrompts).toEqual(resultPrompts);
    expect(component.results()[0].children[0].enteredResultPrompts).toEqual(childResultPrompts);
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));

  it('should store the validation errors emitted by result-information, and reset them to null', waitForAsync(() => {
    setup();
    const errors = [{ id: 'account-note-line1', message: 'Enter account note line 1' }];

    component.onResultInformationErrors(errors);

    expect(component.errors()).toEqual(errors);

    component.onResultInformationErrors(null);

    expect(component.errors()).toBeNull();
  }));

  it('should store the pending target and navigate to court-selection when findAvailableHearing is emitted', waitForAsync(() => {
    setup();

    component.onFindAvailableHearing({ id: 'entry-1', path: ['child'], capturedResults: [] });

    expect(component.store.pendingTarget()).toEqual({ id: 'entry-1', path: ['child'] });
    expect(navigate).toHaveBeenCalledWith(['..', 'court-selection'], {
      relativeTo: expect.anything()
    });
  }));

  it('should persist captured result prompts for other rows before navigating to find an available hearing', waitForAsync(() => {
    setup();
    const id = component.results()[0].id;
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

    component.onFindAvailableHearing({
      id: 'entry-nhmc',
      path: [],
      capturedResults: [{ id, resultPrompts, children: [] }]
    });

    expect(component.results()[0].enteredResultPrompts).toEqual(resultPrompts);
  }));
});
