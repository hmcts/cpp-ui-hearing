import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { SelectOption } from '@cpp/pdk';
import { AppConfigService } from '../../../config';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultEnforcementContainer } from '../bulk-result-enforcement.container';
import {
  BulkResultEnforcementFiltersComponent,
  BulkResultEnforcementTableComponent
} from '../../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../../components/bulk-result-enforcement-table/bulk-result-enforcement-table.component';
import { BulkResultEnforcementStore } from '../../state';
import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementFilters,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup
} from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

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

@Component({ selector: 'bulk-result-enforcement-filters', template: '' })
class MockBulkResultEnforcementFiltersComponent {
  initialValues = input<BulkResultEnforcementFilters | null>(null);
  businessTypeOptions = input<SelectOption<string>[]>([]);
  submitForm = output<BulkResultEnforcementFilters>();
}

@Component({ selector: 'bulk-result-enforcement-table', template: '' })
class MockBulkResultEnforcementTableComponent {
  sections = input<BulkResultEnforcementCourtRoomSection[]>([]);
  selectedHearingIds = input<string[]>([]);
  allSelected = input(false);
  currentPage = input(1);
  pageSize = input(10);
  totalPages = input(0);
  caseAtAGlanceBaseUrl = input('');
  maxSelection = input(100);
  toggleHearing = output<HearingSelectionEvent>();
  toggleSection = output<SectionSelectionEvent>();
  toggleAll = output<boolean>();
  pageChange = output<number>();
}

const hearing = {
  id: '1',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  hearingType: 'First hearing',
  businessType: 'ENF',
  defendantName: 'Alan TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court']
} as BulkResultEnforcementHearing;

describe('BulkResultEnforcementContainer', () => {
  let component: BulkResultEnforcementContainer;
  let fixture: ComponentFixture<BulkResultEnforcementContainer>;
  let navigate: jest.Mock;
  let getHearings: jest.Mock;
  let fetchParsedResultDefinition: jest.Mock;
  let getConfig: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    getHearings = jest
      .fn()
      .mockReturnValue(of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 }));
    fetchParsedResultDefinition = jest
      .fn()
      .mockReturnValue(
        of({ orderedDate: '2024-08-13', originalText: 'TEXT', unresolvedParts: [] })
      );
    getConfig = jest.fn().mockReturnValue(of({ maxBatchSize: 100 }));

    TestBed.configureTestingModule({
      imports: [BulkResultEnforcementContainer],
      providers: [
        BulkResultEnforcementStore,
        { provide: BulkResultEnforcementService, useValue: { getHearings, getConfig } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        {
          provide: AppConfigService,
          useValue: { appUrl: 'appUrl' }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } }
      ],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(BulkResultEnforcementContainer, {
        remove: {
          imports: [BulkResultEnforcementFiltersComponent, BulkResultEnforcementTableComponent]
        },
        add: {
          imports: [
            MockBulkResultEnforcementFiltersComponent,
            MockBulkResultEnforcementTableComponent
          ]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(BulkResultEnforcementContainer);
    component = fixture.componentInstance;
    component.store.loadConfig().subscribe();
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup();
    expect(component).toBeTruthy();
  }));

  it('should show neither the message nor the table before a search is performed', waitForAsync(() => {
    setup();

    expect(
      fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'))
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeNull();
  }));

  it('should show "No hearings found for selected filters" when the search returns none', waitForAsync(() => {
    setup();
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    const message = fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'));
    expect(message.nativeElement.textContent).toContain('No hearings found for selected filters');
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeNull();
  }));

  it('should show the table and hide the message when the search returns hearings', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'))
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeTruthy();
  }));

  it('should show the total matched count from the search, not just the current page size', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 237, inFlightCount: 0 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    const message = fixture.debugElement.query(By.css('[data-test-id="hearingsSummaryMessage"]'));
    expect(message.nativeElement.textContent).toContain('Showing 1 of 237 hearings on');
  }));

  it('should show a pluralised sharing-status message when cases are being shared', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 1 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    const message = fixture.debugElement.query(By.css('[data-test-id="inFlightSharingMessage"]'));
    expect(message.nativeElement.textContent).toContain('Results for 1 case are being shared');
  }));

  it('should pluralise the sharing-status message for more than one case', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 3 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    const message = fixture.debugElement.query(By.css('[data-test-id="inFlightSharingMessage"]'));
    expect(message.nativeElement.textContent).toContain('Results for 3 cases are being shared');
  }));

  it('should not show the sharing-status message when no cases are being shared', waitForAsync(() => {
    setup();
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('[data-test-id="inFlightSharingMessage"]'))
    ).toBeNull();
  }));

  it('should reset the selection when new filters are submitted', waitForAsync(() => {
    setup();

    component.onSubmitFormFilters({ courtSession: 'ANY' });

    expect(getHearings).toHaveBeenCalledWith({ courtSession: 'ANY', pageNumber: 1 });
    expect(component.store.selectedHearingIds()).toEqual([]);
  }));

  it('should preserve the selection when changing page', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 2, totalMatched: 2, inFlightCount: 0 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    component.store.setHearingsSelection(['1'], true, component.store.maxSelection());

    component.onPageChange(2);

    expect(getHearings).toHaveBeenCalledWith({ courtSession: 'ANY', pageNumber: 2 });
    expect(component.store.selectedHearingIds()).toEqual(['1']);
  }));

  it('should derive maxSelection from the config maxBatchSize, not the search response pageSize', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, pageSize: 5, inFlightCount: 0 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });

    expect(component.maxSelection).toBe(100);
  }));

  it('should show the page size and max selection as separate values', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({
        groups: toGroups([hearing]),
        totalPages: 1,
        totalMatched: 1,
        pageSize: 5,
        inFlightCount: 0
      })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    fixture.detectChanges();

    const message = fixture.debugElement.query(By.css('[data-test-id="selectionLimitMessage"]'));
    expect(message.nativeElement.textContent).toContain('Up to 5 cases are shown on each page');
    expect(message.nativeElement.textContent).toContain('select up to 100 cases at a time');
  }));

  it('should reset the result-selection draft when new filters are submitted', waitForAsync(() => {
    setup();
    const id = component.store.selectedResults()[0].id;
    component.store.selectResult(id, 'TEXT', '2024-08-13');

    component.onSubmitFormFilters({ courtSession: 'ANY' });

    expect(component.store.resolvedResultEntries()).toHaveLength(1);
    expect(component.store.resolvedResultEntries()[0].shortCode).toBeNull();
    expect(component.store.canContinue()).toBe(false);
  }));

  it('should preserve the result-selection draft when changing page', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 2, totalMatched: 2, inFlightCount: 0 })
    );
    component.onSubmitFormFilters({ courtSession: 'ANY' });
    const id = component.store.selectedResults()[0].id;
    component.store.selectResult(id, 'TEXT', '2024-08-13');

    component.onPageChange(2);

    expect(component.store.resolvedResultEntries()[0].shortCode).toBe('TEXT');
  }));

  it('should navigate to result-selected-hearings', waitForAsync(() => {
    setup();

    component.onResultSelectedCases();

    expect(navigate).toHaveBeenCalledWith(['result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));
});
