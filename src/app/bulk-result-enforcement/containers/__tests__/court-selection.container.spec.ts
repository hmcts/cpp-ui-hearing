import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { OrganisationUnit } from '@cpp/reference-data';
import { SchedulingService } from '@cpp/scheduling';
import { JurisdictionType } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { CourtSelectionContainer } from '../court-selection.container';
import { CourtSelectionComponent } from '../../../results/hearing-details/court-selection/court-selection.component';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

@Component({ selector: 'court-selection', template: '' })
class MockCourtSelectionComponent {
  backUrl = input<string[]>();
  jurisdictionType = input<JurisdictionType>();
  continue = output<OrganisationUnit>();
}

describe('CourtSelectionContainer', () => {
  let component: CourtSelectionContainer;
  let fixture: ComponentFixture<CourtSelectionContainer>;
  let navigate: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [CourtSelectionContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })) }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(CourtSelectionContainer, {
        remove: { imports: [CourtSelectionComponent] },
        add: { imports: [MockCourtSelectionComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(CourtSelectionContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should store the selected court and navigate to allocate-hearing', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const courtCentre = { id: 'court-1' } as OrganisationUnit;

    component.onCourtSelected(courtCentre);

    expect(component['store'].selectedCourtCentre()).toBe(courtCentre);
    expect(navigate).toHaveBeenCalledWith(['..', 'allocate-hearing'], {
      relativeTo: expect.anything()
    });
  }));

  it('should clear any previous search results when a court is selected', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const schedulingService = TestBed.inject(SchedulingService);
    (schedulingService.searchHearingSlots as jest.Mock).mockReturnValue(
      of({ hearingSlots: [{ courtScheduleId: 'slot-1' }], totalResults: 5, notes: [] })
    );
    component['store'].searchHearingSlots({
      sessionStartDate: '2026-12-16',
      jurisdiction: 'MAGISTRATES'
    } as never);
    expect(component['store'].totalResults()).toBe(5);

    component.onCourtSelected({ id: 'court-2' } as OrganisationUnit);

    expect(component['store'].hearingSlots()).toEqual([]);
    expect(component['store'].totalResults()).toBe(-1);
  }));
});
