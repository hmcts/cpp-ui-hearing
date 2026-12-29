import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { OrganisationUnit, RotaBusinessType, RotaBusinessTypeCode } from '@cpp/reference-data';
import { SchedulingService } from '@cpp/scheduling';
import { AttendanceTypeEnum } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { ResolvedParsedResult } from '../../../results/results.interfaces';
import {
  BatchSubmitted,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup
} from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';

function buildBusinessType(
  typeCode: string,
  typeDescription: string,
  seqNum: number
): RotaBusinessType {
  return {
    id: typeCode,
    typeCode: typeCode as RotaBusinessTypeCode,
    typeDescription,
    seqNum,
    slot: false,
    duration: false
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

describe('BulkResultEnforcementStore', () => {
  type TestStore = InstanceType<typeof BulkResultEnforcementStore>;
  let store: TestStore;
  let bulkResultEnforcementService: jest.Mocked<
    Pick<
      BulkResultEnforcementService,
      'getHearings' | 'getBusinessTypes' | 'getConfig' | 'submitBatch'
    >
  >;

  const hearing = {
    id: '1',
    caseId: '',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1',
    businessType: 'ENF'
  } as BulkResultEnforcementHearing;

  let fetchParsedResultDefinition: jest.Mock;

  beforeEach(() => {
    bulkResultEnforcementService = {
      getHearings: jest.fn(),
      getBusinessTypes: jest.fn(),
      getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })),
      submitBatch: jest.fn()
    };
    fetchParsedResultDefinition = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } },
        BulkResultEnforcementStore
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(BulkResultEnforcementStore);
  });

  it('should report an empty, unsearched view model before a search is performed', () => {
    expect(store.vm().totalNumber).toBe(0);
    expect(store.vm().hasSearched).toBe(false);
  });

  it('should group hearings into sections for the view model', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 237, inFlightCount: 0 })
    );

    store.search({ filterOptions: {} });

    const vm = store.vm();
    expect(vm.totalNumber).toBe(1);
    expect(vm.totalMatched).toBe(237);
    expect(vm.hasSearched).toBe(true);
    expect(vm.inFlightCount).toBe(0);
    expect(vm.sections).toEqual([
      {
        key: '2024-08-13|room-1',
        hearingDate: '2024-08-13',
        courtRoomName: 'Courtroom 1',
        judiciary: undefined,
        failedToShare: false,
        hearings: [{ ...hearing, businessType: 'ENF' }]
      }
    ]);
  });

  it('should use the backend-provided displayedCount for totalNumber when present', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({
        groups: toGroups([hearing]),
        totalPages: 1,
        totalMatched: 237,
        displayedCount: 100,
        inFlightCount: 0
      })
    );

    store.search({ filterOptions: {} });

    expect(store.vm().totalNumber).toBe(100);
  });

  it('should report the number of cases currently being shared in the view model', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 3 })
    );

    store.search({ filterOptions: {} });

    expect(store.vm().inFlightCount).toBe(3);
  });

  it('should show the business type description, not the code, in the view model sections once business types are loaded', () => {
    bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
      of([buildBusinessType('ENF', 'Enforcement', 1)])
    );
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );

    store.loadBusinessTypes().subscribe();
    store.search({ filterOptions: {} });

    expect(store.vm().sections[0].hearings[0].businessType).toBe('Enforcement');
  });

  it('should resolve the business type description on selected hearings', () => {
    bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
      of([buildBusinessType('ENF', 'Enforcement', 1)])
    );
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );

    store.loadBusinessTypes().subscribe();
    store.search({ filterOptions: {} });
    store.setHearingsSelection(['1'], true, 100);

    expect(store.selectedHearingsWithBusinessTypeDescription()).toEqual([
      { ...hearing, businessType: 'Enforcement' }
    ]);
  });

  describe('submitBatch', () => {
    // TEXT as reference data's notepad parse returns it (parity/TEXT.json in
    // the bulk resulting service).
    function buildTextResult(
      category: ResolvedParsedResult['category'] | null = 'A'
    ): ResolvedParsedResult {
      return {
        orderedDate: '2026-12-14',
        originalText: 'text',
        resultDefinitionId: '98138ec8-5dd3-11e8-9c2d-fa7ae01bbebc',
        label: 'Text',
        shortCode: 'text',
        resultLevel: 'O',
        ...(category ? { category } : {}),
        nonStandaloneAncillaryResult: true,
        excludedFromResults: false,
        promptChoices: [],
        conditionalMandatory: false,
        unresolvedParts: [],
        resolvedResultPrompts: []
      };
    }

    beforeEach(() => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
      );
      store.search({
        filterOptions: {
          courtCentre: { id: 'court-centre-1' } as OrganisationUnit,
          hearingDate: '2024-08-13'
        }
      });
      store.setHearingsSelection(['1'], true, 100);

      fetchParsedResultDefinition.mockReturnValue(of(buildTextResult()));
      const id = store.selectedResults()[0].id;
      store.selectResult(id, 'TEXT', '2024-08-13');
      store.setAttendanceType(AttendanceTypeEnum.IN_PERSON);
    });

    it('should build the payload from the current selection, hearings and attendance type, and submit it', () => {
      bulkResultEnforcementService.submitBatch.mockReturnValue(
        of<BatchSubmitted>({ bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] })
      );

      store.submitBatch();

      const submittedBody = bulkResultEnforcementService.submitBatch.mock.calls[0][0];
      expect(submittedBody.courtCentreId).toBe('court-centre-1');
      expect(submittedBody.hearingDate).toBe('2024-08-13');
      expect(submittedBody.hearingIds).toEqual(['1']);
      expect(submittedBody.attendanceType).toBe(AttendanceTypeEnum.IN_PERSON);
      expect(submittedBody.template).toEqual([
        expect.objectContaining({
          shortCode: 'TEXT',
          resultLabel: 'Text',
          level: 'OFFENCE',
          category: 'A',
          nonStandaloneAncillaryResult: true
        })
      ]);
    });

    it('should record the response as the last submission once it succeeds', () => {
      const response: BatchSubmitted = { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] };
      bulkResultEnforcementService.submitBatch.mockReturnValue(of(response));

      store.submitBatch();

      expect(store.lastSubmission()).toEqual(response);
      expect(store.submitting()).toBe(false);
      expect(store.submitError()).toBeNull();
    });

    it('should record a mapped error message when the submission fails, without touching lastSubmission', () => {
      bulkResultEnforcementService.submitBatch.mockReturnValue(
        throwError(() => ({ error: JSON.stringify({ code: 'BATCH_SIZE_EXCEEDED' }) }))
      );

      store.submitBatch();

      expect(store.submitError()).toBe(
        'Too many cases selected. Reduce your selection and try again.'
      );
      expect(store.submitting()).toBe(false);
      expect(store.lastSubmission()).toBeNull();
    });

    it('identifies a rejected prompt by its submitted label without showing its value', () => {
      store.setResultPrompts(store.selectedResults()[0].id, [
        { type: 'TXT', promptId: '1', promptRef: 'text', label: 'Text', value: 'Private note' }
      ]);
      // A string, as CppHttp delivers it.
      const error = JSON.stringify({
        code: 'TEMPLATE_INVALID',
        templateProblems: [
          { check: 'PROMPT_VALUE', lineIndex: 0, field: 'prompts[0].value', sent: 'Private note' }
        ]
      });
      bulkResultEnforcementService.submitBatch.mockReturnValue(throwError(() => ({ error })));
      store.submitBatch();
      expect(store.submitError()).toBe('Check the value entered for Text (TEXT) and try again.');
      expect(store.submitting()).toBe(false);
    });

    it('should not submit, and should say why, when a result has no category', () => {
      fetchParsedResultDefinition.mockReturnValue(of(buildTextResult(null)));
      store.selectResult(store.selectedResults()[0].id, 'TEXT', '2024-08-13');

      store.submitBatch();

      expect(bulkResultEnforcementService.submitBatch).not.toHaveBeenCalled();
      expect(store.submitError()).toBe(
        'TEXT cannot be shared in bulk because its result category is missing from reference data. Remove the result or contact support.'
      );
      expect(store.submitting()).toBe(false);
      expect(store.lastSubmission()).toBeNull();
    });

    it('should still submit once the result is selected again with a category', () => {
      const id = store.selectedResults()[0].id;
      fetchParsedResultDefinition.mockReturnValue(of(buildTextResult(null)));
      store.selectResult(id, 'TEXT', '2024-08-13');
      store.submitBatch();
      expect(store.submitError()).not.toBeNull();

      const response: BatchSubmitted = { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] };
      bulkResultEnforcementService.submitBatch.mockReturnValue(of(response));
      fetchParsedResultDefinition.mockReturnValue(of(buildTextResult()));
      store.selectResult(id, 'TEXT', '2024-08-13');
      store.submitBatch();

      expect(bulkResultEnforcementService.submitBatch).toHaveBeenCalledTimes(1);
      expect(store.submitError()).toBeNull();
      expect(store.lastSubmission()).toEqual(response);
    });
  });
});
