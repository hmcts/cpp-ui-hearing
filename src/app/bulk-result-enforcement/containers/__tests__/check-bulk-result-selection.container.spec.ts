import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { SchedulingService } from '@cpp/scheduling';
import { AttendanceTypeEnum } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { ResolvedParsedResult } from '../../../results/results.interfaces';
import { CheckBulkResultSelectionContainer } from '../check-bulk-result-selection.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

function buildResolvedResult(shortCode: string, label: string): ResolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText: shortCode,
    resultDefinitionId: `id-${shortCode}`,
    label,
    shortCode,
    resultLevel: 'C',
    excludedFromResults: false,
    promptChoices: [],
    conditionalMandatory: false,
    unresolvedParts: [],
    resolvedResultPrompts: []
  };
}

describe('CheckBulkResultSelectionContainer', () => {
  let component: CheckBulkResultSelectionContainer;
  let fixture: ComponentFixture<CheckBulkResultSelectionContainer>;
  let navigate: jest.Mock;
  let fetchParsedResultDefinition: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    fetchParsedResultDefinition = jest.fn();

    TestBed.configureTestingModule({
      imports: [CheckBulkResultSelectionContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })) }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(CheckBulkResultSelectionContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should report the number of selected hearings from the store', waitForAsync(() => {
    setup();
    component.store.setHearingsSelection(['hearing-1', 'hearing-2'], true, 100);
    fixture.detectChanges();

    expect(component.selectedHearingsCount()).toBe(2);
  }));

  it('should build a result information group for the resolved result in the store', waitForAsync(() => {
    setup();
    const id = component.store.selectedResults()[0].id;
    fetchParsedResultDefinition.mockReturnValue(
      of(buildResolvedResult('AECB', 'Adjournment (bulk enforcement case)'))
    );
    component.store.selectResult(id, 'AECB', '2024-08-13');
    fixture.detectChanges();

    expect(component.resultInformationGroups()).toEqual([
      {
        label: 'Result 1 of 1',
        rows: [{ label: 'Result', value: 'Adjournment (bulk enforcement case)' }]
      }
    ]);
  }));

  it('should build a result information group for every resolved result, not just the first', waitForAsync(() => {
    setup();
    const firstId = component.store.selectedResults()[0].id;
    component.store.addResult();
    const secondId = component.store.selectedResults()[1].id;
    fetchParsedResultDefinition
      .mockReturnValueOnce(of(buildResolvedResult('TEXT', 'Text')))
      .mockReturnValueOnce(of(buildResolvedResult('TEXT', 'Text')));
    component.store.selectResult(firstId, 'TEXT', '2024-08-13');
    component.store.selectResult(secondId, 'TEXT', '2024-08-13');
    fixture.detectChanges();

    expect(component.resultInformationGroups()).toEqual([
      { label: 'Result 1 of 2', rows: [{ label: 'Result', value: 'Text' }] },
      { label: 'Result 2 of 2', rows: [{ label: 'Result', value: 'Text' }] }
    ]);
  }));

  it('should return no groups when nothing has resolved', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component.resultInformationGroups()).toEqual([]);
  }));

  it('should default the defendant presence option to Not present', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component.store.attendanceType()).toBe(AttendanceTypeEnum.NOT_PRESENT);
  }));

  it('should track the selected defendant presence option', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onDefendantPresenceChange(AttendanceTypeEnum.IN_PERSON);

    expect(component.store.attendanceType()).toBe(AttendanceTypeEnum.IN_PERSON);
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..', 'result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));

  it('should navigate to apply-share-results-confirmation when Save and share results is clicked', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onSaveAndShareResults();

    expect(navigate).toHaveBeenCalledWith(['..', 'apply-share-results-confirmation'], {
      relativeTo: expect.anything()
    });
  }));
});
