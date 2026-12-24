import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { of } from 'rxjs';
import { getRotaBusinessTypes, HearingType, OrganisationUnit } from '@cpp/reference-data';
import {
  ALLOCATION_FORM_CONFIGS,
  allocationFormConfigs,
  AllocationsFormConfig,
  HearingSlot,
  HearingSlotAllocation,
  MagistratesSchedulingFiltersComponent,
  MagistratesSchedulingSlotsComponent,
  SchedulingFilters,
  SchedulingService,
  SchedulingSlotAllocationSubmit
} from '@cpp/scheduling';
import {
  ChildResultDefinition,
  PromptChoice,
  ResolvedParsedResult
} from '../../../results/results.interfaces';
import { AttendanceTypeEnum } from '../../../core';
import {
  buildBatchSubmission,
  buildCheckResultInformationRows
} from '../../utils/bulk-result-enforcement.helper';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { AllocateHearingContainer } from '../allocate-hearing.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

const nhmcCourtCentre = {
  id: 'court-1',
  oucode: 'B01CX',
  oucodeL3Name: "Lavender Hill Magistrates' Court",
  postcode: 'SW11 1JU'
} as OrganisationUnit;

const reviewHearingType = {
  id: 'hearing-type-review',
  hearingDescription: 'Review',
  defaultDurationMin: 15
} as HearingType;

const firstHearingType = {
  id: 'hearing-type-first-hearing',
  hearingDescription: 'First hearing',
  defaultDurationMin: 10
} as HearingType;

const nhmcPromptChoices: PromptChoice[] = [
  {
    code: 'c-hdate',
    promptRef: 'HDATE',
    label: 'Date of hearing',
    promptOrder: 1,
    required: true,
    type: 'DATE'
  },
  {
    code: 'c-time',
    promptRef: 'timeOfHearing',
    label: 'Time of hearing',
    promptOrder: 2,
    required: true,
    type: 'TIME'
  },
  {
    code: 'c-hcroom',
    promptRef: 'HCROOM',
    label: 'Courtroom',
    promptOrder: 3,
    required: false,
    type: 'HCROOM'
  },
  {
    code: 'c-htype',
    promptRef: 'HTYPE',
    label: 'Hearing type',
    promptOrder: 4,
    required: true,
    type: 'TXT'
  },
  {
    code: 'c-hest',
    promptRef: 'HEST',
    label: 'Estimated duration',
    promptOrder: 5,
    required: true,
    type: 'DURATION',
    durationSequence: 1,
    multipleAllowed: false,
    children: []
  },
  {
    code: 'c-hchouse',
    promptRef: 'hCHOUSE',
    label: 'Courthouse',
    promptOrder: 6,
    required: true,
    type: 'NAMEADDRESS',
    addressType: 'Organisation',
    listLabel: 'Courthouse',
    children: [
      {
        label: 'Name',
        code: 'c-orgname',
        type: 'TXT',
        promptRef: 'hCHOUSE_orgname',
        partName: 'OrganisationName',
        sequence: 1
      },
      {
        label: 'Postcode',
        code: 'c-postcode',
        type: 'TXT',
        promptRef: 'hCHOUSE_postcode',
        partName: 'PostCode',
        sequence: 2
      }
    ]
  }
];

function buildResolvedResult(
  shortCode: string,
  label: string,
  promptChoices: PromptChoice[] = [],
  childResultDefinitions: ChildResultDefinition[] = []
): ResolvedParsedResult {
  return {
    orderedDate: '2026-12-16',
    originalText: shortCode,
    resultDefinitionId: `id-${shortCode}`,
    label,
    shortCode,
    resultLevel: 'C',
    category: 'I',
    excludedFromResults: false,
    promptChoices,
    conditionalMandatory: false,
    unresolvedParts: [],
    resolvedResultPrompts: [],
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

function buildHearingSlotAllocation(): HearingSlotAllocation {
  return {
    hearingSlot: {
      courtScheduleId: 'slot-1',
      panel: 'ADULT',
      sessionDate: '2026-12-24',
      courtHouseName: "Lavender Hill Magistrates' Court",
      courtRoomName: 'Courtroom 02',
      courtSession: 'AM',
      businessType: 'DVLA',
      hearingType: 'First hearing',
      ouCode: 'B01CX',
      slotStartTimes: [],
      slotBased: true,
      sessionStartTime: '2026-12-24T10:00:00',
      sessionEndTime: '2026-12-24T11:00:00',
      minHearingTime: '2026-12-24T10:00:00',
      maxHearingTime: '2026-12-24T11:00:00',
      overbookingAllowed: false,
      createdOn: '2026-12-01T00:00:00',
      updatedOn: '2026-12-01T00:00:00'
    } as HearingSlot,
    hearingSlotTime: '2026-12-24T10:00:00'
  };
}

@Component({ selector: 'magistrates-scheduling-filters', template: '' })
class MockMagistratesSchedulingFiltersComponent {
  organisationUnits = input<OrganisationUnit[]>([]);
  rotaBusinessTypes = input<unknown[]>([]);
  defaultValues = input<Partial<SchedulingFilters>>();
  filtersSubmit = output<SchedulingFilters>();
  errors = output<unknown>();
}

@Component({ selector: 'magistrates-scheduling-slots', template: '' })
class MockMagistratesSchedulingSlotsComponent {
  selectionMode = input<string>();
  hearingSlots = input<unknown[]>([]);
  rotaBusinessTypes = input<unknown[]>([]);
  currentPage = input<number>();
  pageSize = input<number>();
  totalResults = input<number>();
  formConfig = input<AllocationsFormConfig>();
  hearingTypes = input<HearingType[]>([]);
  hearingType = input<HearingType>();
  pageChange = output<number>();
  hearingSlotAllocations = output<SchedulingSlotAllocationSubmit>();
}

describe('AllocateHearingContainer', () => {
  let component: AllocateHearingContainer;
  let fixture: ComponentFixture<AllocateHearingContainer>;
  let navigate: jest.Mock;
  let searchHearingSlots: jest.Mock;
  let fetchParsedResultDefinition: jest.Mock;
  let mockStore: MockStore;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    searchHearingSlots = jest
      .fn()
      .mockReturnValue(of({ hearingSlots: [], totalResults: 0, notes: [] }));
    fetchParsedResultDefinition = jest.fn();

    TestBed.configureTestingModule({
      imports: [AllocateHearingContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })) }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } },
        { provide: SchedulingService, useValue: { searchHearingSlots } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: ALLOCATION_FORM_CONFIGS, useValue: allocationFormConfigs },
        provideMockStore({
          initialState: {
            referenceData: {
              organisationUnits: [nhmcCourtCentre],
              hearingTypes: [reviewHearingType, firstHearingType]
            }
          }
        })
      ],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(AllocateHearingContainer, {
        remove: {
          imports: [MagistratesSchedulingFiltersComponent, MagistratesSchedulingSlotsComponent]
        },
        add: {
          imports: [
            MockMagistratesSchedulingFiltersComponent,
            MockMagistratesSchedulingSlotsComponent
          ]
        }
      })
      .compileComponents();

    mockStore = TestBed.inject(MockStore);
    // getOrganisationUnits is a plain selector function (not memoized), so it
    // isn't overridable via MockStore.overrideSelector - it's exercised
    // against the empty initialState instead, same as every other reference
    // data selector this container doesn't directly assert on.
    mockStore.overrideSelector(getRotaBusinessTypes, []);

    fixture = TestBed.createComponent(AllocateHearingContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should expose the hearing types and a form config enabling the hearing-type dropdown', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component.hearingTypes()).toEqual([reviewHearingType, firstHearingType]);
    expect(component.allocationFormConfig).toEqual({ formFields: ['hearingType'] });
  }));

  it('should default the hearing-type dropdown to "First hearing"', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component.defaultHearingType()).toEqual(firstHearingType);
  }));

  it('should prefill the default values with the court selected on the previous screen', waitForAsync(() => {
    setup();
    const courtCentre = { id: 'court-1', oucode: 'B01CX' } as OrganisationUnit;
    component.store.setSelectedCourtCentre(courtCentre);

    expect(component.defaultValues().organisationUnit).toBe(courtCentre);
    expect(component.defaultValues().sessionStartDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }));

  it('should map the submitted filters to search params and start a search', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    component.store.setHearingsSelection(['hearing-1', 'hearing-2', 'hearing-3'], true, 100);
    const organisationUnit = { id: 'court-1', oucode: 'B01CX' } as OrganisationUnit;
    const filters = {
      organisationUnit,
      sessionStartDate: '2026-12-16',
      courtRoomId: 'room-1'
    } as SchedulingFilters;

    component.onSearch(filters);

    expect(searchHearingSlots).toHaveBeenCalledWith({
      sessionStartDate: '2026-12-16',
      courtRoomId: 'room-1',
      ouCode: 'B01CX',
      pageNumber: 1,
      pageSize: 10,
      jurisdiction: 'MAGISTRATES',
      slots: 3
    });
  }));

  it('should re-search with the previous filters and the new page number', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    component.store.setHearingsSelection(['hearing-1', 'hearing-2', 'hearing-3'], true, 100);
    component.onSearch({ sessionStartDate: '2026-12-16' } as SchedulingFilters);
    searchHearingSlots.mockClear();

    component.onPageChange(2);

    expect(searchHearingSlots).toHaveBeenCalledWith({
      sessionStartDate: '2026-12-16',
      pageNumber: 2,
      pageSize: 10,
      jurisdiction: 'MAGISTRATES',
      slots: 3
    });
  }));

  it('should not search when changing page before any search has been performed', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onPageChange(2);

    expect(searchHearingSlots).not.toHaveBeenCalled();
  }));

  it('should navigate back to result-selected-hearings without updating anything when no slot was allocated', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onHearingSlotAllocations({ hearingSlotAllocations: [] });

    expect(navigate).toHaveBeenCalledWith(['..', 'result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));

  it('should navigate back without updating anything when there is no pending target', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onHearingSlotAllocations({ hearingSlotAllocations: [buildHearingSlotAllocation()] });

    expect(navigate).toHaveBeenCalledWith(['..', 'result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));

  it('should build and store the hearing result prompts for the targeted result, then navigate back', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const id = component.store.selectedResults()[0].id;
    fetchParsedResultDefinition.mockReturnValue(
      of(buildResolvedResult('NHMC', "Next hearing in magistrates' court", nhmcPromptChoices))
    );
    component.store.selectResult(id, 'NHMC', '2026-12-16');
    component.store.setPendingAllocateHearingTarget({ id, path: [] });

    component.onHearingSlotAllocations({ hearingSlotAllocations: [buildHearingSlotAllocation()] });

    const entry = component.store.resolvedResultEntries().find(result => result.id === id);
    expect(entry?.enteredResultPrompts).toEqual([
      {
        promptRef: 'HDATE',
        promptId: 'c-hdate',
        label: 'Date of hearing',
        type: 'DATE',
        value: '2026-12-24'
      },
      {
        promptRef: 'timeOfHearing',
        promptId: 'c-time',
        label: 'Time of hearing',
        type: 'TIME',
        value: '10:00'
      },
      {
        promptRef: 'HCROOM',
        promptId: 'c-hcroom',
        label: 'Courtroom',
        type: 'HCROOM',
        value: 'Courtroom 02'
      },
      {
        promptRef: 'HTYPE',
        promptId: 'c-htype',
        label: 'Hearing type',
        type: 'TXT',
        value: 'First hearing'
      },
      {
        promptRef: 'HEST',
        promptId: 'c-hest',
        label: 'Estimated duration',
        type: 'DURATION',
        value: [{ label: 'MINUTES', value: 20 }]
      },
      {
        promptRef: 'hCHOUSE',
        promptId: 'c-hchouse',
        label: 'Courthouse',
        type: 'NAMEADDRESS',
        value: [
          {
            promptRef: 'hCHOUSE_orgname',
            promptId: 'c-orgname',
            label: 'Name',
            type: 'TXT',
            value: "Lavender Hill Magistrates' Court"
          },
          {
            promptRef: 'hCHOUSE_postcode',
            promptId: 'c-postcode',
            label: 'Postcode',
            type: 'TXT',
            value: 'SW11 1JU'
          }
        ]
      }
    ]);
    expect(component.store.pendingTarget()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['..', 'result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));

  it('should prefer the selected hearing type over the raw slot type and its default duration over the hardcoded fallback', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const id = component.store.selectedResults()[0].id;
    fetchParsedResultDefinition.mockReturnValue(
      of(buildResolvedResult('NHMC', "Next hearing in magistrates' court", nhmcPromptChoices))
    );
    component.store.selectResult(id, 'NHMC', '2026-12-16');
    component.store.setPendingAllocateHearingTarget({ id, path: [] });

    component.onHearingSlotAllocations({
      hearingSlotAllocations: [buildHearingSlotAllocation()],
      hearingType: reviewHearingType
    });

    const entry = component.store.resolvedResultEntries().find(result => result.id === id);
    expect(entry?.enteredResultPrompts.find(p => p.promptRef === 'HTYPE')?.value).toBe('Review');
    expect(entry?.enteredResultPrompts.find(p => p.promptRef === 'HEST')?.value).toEqual([
      { label: 'MINUTES', value: 15 }
    ]);
  }));

  it('should show the allocated AECB courtroom and submit it on the NHMC child line', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const id = component.store.selectedResults()[0].id;
    fetchParsedResultDefinition
      .mockReturnValueOnce(
        of(
          buildResolvedResult(
            'AECB',
            'Adjournment (bulk enforcement case)',
            [],
            [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
          )
        )
      )
      .mockReturnValueOnce(
        of(buildResolvedResult('NHMC', "Next hearing in magistrates' court", nhmcPromptChoices))
      );
    component.store.selectResult(id, 'AECB', '2026-12-16');
    component.store.setPendingAllocateHearingTarget({ id, path: ['nhmc'] });

    component.onHearingSlotAllocations({ hearingSlotAllocations: [buildHearingSlotAllocation()] });

    const entry = component.store.resolvedResultEntries().find(result => result.id === id);
    const child = entry?.children.find(c => c.path.join('>') === 'nhmc');
    expect(child?.enteredResultPrompts).toHaveLength(6);
    expect(child?.enteredResultPrompts.find(p => p.promptRef === 'HDATE')?.value).toBe(
      '2026-12-24'
    );
    expect(buildCheckResultInformationRows(entry)).toContainEqual({
      label: 'Courtroom',
      value: 'Courtroom 02'
    });

    const { template } = buildBatchSubmission({
      selectedHearingIds: ['hearing-1'],
      courtCentreId: nhmcCourtCentre.id,
      hearingDate: '2026-12-16',
      resolvedResultEntries: component.store.resolvedResultEntries(),
      attendanceType: AttendanceTypeEnum.NOT_PRESENT
    });
    const nextHearing = template.find(line => line.shortCode === 'nhmc');
    expect(nextHearing?.prompts).toContainEqual({
      id: 'c-hcroom',
      promptRef: 'HCROOM',
      label: 'Courtroom',
      value: 'Courtroom 02'
    });
    expect(component.store.pendingTarget()).toBeNull();
  }));

  it('should navigate back to court-selection when the back link is used', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..', 'court-selection'], {
      relativeTo: expect.anything()
    });
  }));
});
