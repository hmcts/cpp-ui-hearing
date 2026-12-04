import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { BulkResultingTableComponent } from '../bulk-resulting-table.component';
import { BulkResultingHearing } from '../../../model';
import { groupHearingsIntoSections } from '../../../utils/bulk-resulting.helper';

const hearing = (overrides: Partial<BulkResultingHearing>): BulkResultingHearing => ({
  id: 'h1',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  failedToShare: false,
  defendantName: 'Alan TESTENFONE',
  isOrganisation: false,
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court'],
  cases: [],
  ...overrides
});

describe('BulkResultingTableComponent', () => {
  let fixture: ComponentFixture<BulkResultingTableComponent>;

  const render = (hearings: BulkResultingHearing[]) => {
    TestBed.configureTestingModule({
      imports: [BulkResultingTableComponent],
      providers: [provideRouter([])],
      teardown: { destroyAfterEach: false }
    });
    fixture = TestBed.createComponent(BulkResultingTableComponent);
    fixture.componentInstance.sections = groupHearingsIntoSections(hearings);
    fixture.detectChanges();
  };

  const texts = (selector: string): string[] =>
    fixture.debugElement
      .queryAll(By.css(selector))
      .map(element => element.nativeElement.textContent.trim());

  const rowCells = (rowIndex: number): string[] =>
    fixture.debugElement
      .queryAll(By.css('[data-test-id="bulkResultingHearingRow"]'))
      [rowIndex].queryAll(By.css('td'))
      .slice(1)
      .map(cell => cell.nativeElement.textContent.trim());

  it('should show the columns from the story', () => {
    render([hearing({})]);

    expect(texts('thead th').slice(1)).toEqual([
      'Business type',
      'Defendant name',
      'Date of birth',
      'Account number',
      'URN',
      'Offence'
    ]);
  });

  it('should show "-" for a missing business type and the hearing type is not shown', () => {
    render([hearing({ hearingType: 'First hearing' })]);

    expect(rowCells(0)[0]).toBe('-');
    expect(fixture.nativeElement.textContent).not.toContain('First hearing');
  });

  it('should show the business type description, not its code', () => {
    render([
      hearing({ businessType: 'ENF', businessTypeDescription: 'Enforcement - ad hoc (manual)' })
    ]);

    expect(rowCells(0)[0]).toBe('Enforcement - ad hoc (manual)');
  });

  it('should show the row values and "-" for the date of birth of an organisation', () => {
    render([
      hearing({}),
      hearing({
        id: 'h2',
        defendantName: 'ACME Ltd',
        isOrganisation: true,
        dateOfBirth: undefined
      })
    ]);

    expect(rowCells(0)).toEqual([
      '-',
      'Alan TESTENFONE',
      '14 March 1975',
      '0100100001C',
      'ENF30110001',
      'Referral by fines officer to court'
    ]);
    expect(rowCells(1)[1]).toBe('ACME Ltd');
    expect(rowCells(1)[2]).toBe('-');
  });

  it('should head the failed group "date: Failed to share" and the others "date: courtroom", in server order', () => {
    render([
      hearing({
        id: 'f1',
        courtRoomId: 'room-2',
        courtRoomName: 'Courtroom 2',
        failedToShare: true
      }),
      hearing({ id: 'f2', failedToShare: true }),
      hearing({ id: 'a', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' }),
      hearing({ id: 'b' })
    ]);

    expect(texts('[data-test-id="section-header"]')).toEqual([
      '13/08/2024: Failed to share',
      '13/08/2024: Courtroom 2',
      '13/08/2024: Courtroom 1'
    ]);
  });

  it('should show the "Failed to share" tag and a "Result individually" link to Manage hearings on failed rows only', () => {
    render([hearing({ id: 'failed-hearing', failedToShare: true }), hearing({ id: 'other' })]);

    expect(texts('[data-test-id="failedToShareTag"]')).toEqual(['Failed to share']);
    const links = fixture.debugElement.queryAll(By.css('[data-test-id="resultIndividuallyLink"]'));
    expect(links).toHaveLength(1);
    expect(links[0].nativeElement.textContent.trim()).toBe('Result individually');
    expect(links[0].nativeElement.getAttribute('href')).toBe('/manage/failed-hearing');
  });

  describe('selection', () => {
    const roomOne = [hearing({ id: 'a' }), hearing({ id: 'b' }), hearing({ id: 'c' })];
    const roomTwo = [
      hearing({ id: 'd', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' }),
      hearing({ id: 'e', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' })
    ];

    const renderSelection = async (
      selectedHearingIds: string[],
      maxSelection: number,
      allSelected = false
    ) => {
      render([...roomOne, ...roomTwo]);
      await update(selectedHearingIds, maxSelection, allSelected);
    };

    const update = async (
      selectedHearingIds: string[],
      maxSelection: number,
      allSelected = false
    ) => {
      fixture.componentRef.setInput('selectedHearingIds', selectedHearingIds);
      fixture.componentRef.setInput('maxSelection', maxSelection);
      fixture.componentRef.setInput('allSelected', allSelected);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };

    const boxes = (selector: string): HTMLInputElement[] =>
      fixture.debugElement
        .queryAll(By.css(`${selector} input[type="checkbox"]`))
        .map(element => element.nativeElement);
    const rowBoxes = () => boxes('[data-test-id="bulkResultingHearingRow"]');
    const sectionBoxes = () => boxes('[data-test-id="sectionHeaderRow"]');
    const headerBox = () => boxes('thead')[0];

    it('should leave every box enabled below the cap', async () => {
      await renderSelection(['a'], 3);

      expect(rowBoxes().map(box => box.disabled)).toEqual([false, false, false, false, false]);
      expect(sectionBoxes().map(box => box.disabled)).toEqual([false, false]);
      expect(headerBox().disabled).toBe(false);
    });

    it('should disable every box, selected or not, while the selection is being shared', async () => {
      render([...roomOne, ...roomTwo]);
      fixture.componentRef.setInput('selectionLocked', true);
      await update(['a', 'b'], 100);

      expect(rowBoxes().every(box => box.disabled)).toBe(true);
      expect(sectionBoxes().every(box => box.disabled)).toBe(true);
      expect(headerBox().disabled).toBe(true);
    });

    it('should disable every unselected box at the cap and leave the selected ones enabled', async () => {
      await renderSelection(['a', 'b', 'd'], 3);

      expect(rowBoxes().map(box => box.disabled)).toEqual([false, false, true, false, true]);
      expect(rowBoxes().map(box => box.checked)).toEqual([true, true, false, true, false]);
    });

    it('should count selections from other pages towards the cap', async () => {
      await renderSelection(['other-page-1', 'other-page-2'], 2);

      expect(rowBoxes().every(box => box.disabled)).toBe(true);
      expect(headerBox().disabled).toBe(true);
    });

    it('should tick a section box only when every hearing under it is selected', async () => {
      await renderSelection(['a', 'b', 'd', 'e'], 100);

      expect(sectionBoxes().map(box => box.checked)).toEqual([false, true]);
    });

    it('should leave a fully selected section enabled at the cap so it can be deselected', async () => {
      await renderSelection(['d', 'e'], 2);

      expect(sectionBoxes().map(box => box.disabled)).toEqual([true, false]);
    });

    it('should tick the header box only when every hearing on the page is selected', async () => {
      await renderSelection(['a', 'b', 'c', 'd'], 100, false);
      expect(headerBox().checked).toBe(false);

      await update(['a', 'b', 'c', 'd', 'e'], 100, true);
      expect(headerBox().checked).toBe(true);
    });

    const recordEmissions = () => {
      const emitted = { hearing: [] as unknown[], section: [] as unknown[], all: [] as boolean[] };
      fixture.componentInstance.toggleHearing.subscribe(event => emitted.hearing.push(event));
      fixture.componentInstance.toggleSection.subscribe(event => emitted.section.push(event));
      fixture.componentInstance.toggleAll.subscribe(selected => emitted.all.push(selected));
      return emitted;
    };

    it('should emit only that hearing when its row box is ticked', async () => {
      await renderSelection([], 100);
      const emitted = recordEmissions();

      rowBoxes()[1].click();

      expect(emitted.hearing).toEqual([{ hearingId: 'b', selected: true }]);
      expect(emitted.section).toEqual([]);
      expect(emitted.all).toEqual([]);
    });

    it('should emit a deselection of only that hearing when a ticked row box is unticked', async () => {
      await renderSelection(['b'], 100);
      const emitted = recordEmissions();

      rowBoxes()[1].click();

      expect(emitted.hearing).toEqual([{ hearingId: 'b', selected: false }]);
      expect(emitted.section).toEqual([]);
      expect(emitted.all).toEqual([]);
    });

    it('should emit a deselection when the ticked header box is unticked', async () => {
      await renderSelection(['a', 'b', 'c', 'd', 'e'], 100, true);
      const emitted = recordEmissions();

      headerBox().click();

      expect(emitted.all).toEqual([false]);
      expect(emitted.hearing).toEqual([]);
      expect(emitted.section).toEqual([]);
    });

    it('should emit the hearings of a section in display order when its box is ticked', async () => {
      await renderSelection([], 100);
      const emitted: unknown[] = [];
      fixture.componentInstance.toggleSection.subscribe(event => emitted.push(event));

      sectionBoxes()[0].click();

      expect(emitted).toEqual([{ hearingIds: ['a', 'b', 'c'], selected: true }]);
    });

    it('should emit a deselection when a ticked section box is unticked', async () => {
      await renderSelection(['d', 'e'], 100);
      const emitted: unknown[] = [];
      fixture.componentInstance.toggleSection.subscribe(event => emitted.push(event));

      sectionBoxes()[1].click();

      expect(emitted).toEqual([{ hearingIds: ['d', 'e'], selected: false }]);
    });

    it('should show a section box unticked when the cap stops it selecting every hearing', async () => {
      await renderSelection(['d'], 3);
      const emitted: unknown[] = [];
      fixture.componentInstance.toggleSection.subscribe(event => emitted.push(event));

      sectionBoxes()[0].click();
      await update(['d', 'a', 'b'], 3);

      expect(emitted).toEqual([{ hearingIds: ['a', 'b', 'c'], selected: true }]);
      expect(sectionBoxes()[0].checked).toBe(false);

      // a case freed elsewhere lets the last one in; the box then ticks
      await update(['a', 'b', 'c'], 3);
      expect(sectionBoxes()[0].checked).toBe(true);
    });

    it('should keep a section box ticked when every hearing under it fits under the cap', async () => {
      await renderSelection([], 3);

      sectionBoxes()[0].click();
      await update(['a', 'b', 'c'], 3);

      expect(sectionBoxes()[0].checked).toBe(true);
    });

    it('should show the header box unticked when the cap stops it selecting every hearing', async () => {
      await renderSelection([], 2);
      const emitted: boolean[] = [];
      fixture.componentInstance.toggleAll.subscribe(selected => emitted.push(selected));

      headerBox().click();
      await update(['a', 'b'], 2, false);

      expect(emitted).toEqual([true]);
      expect(headerBox().checked).toBe(false);
      expect(headerBox().disabled).toBe(true);
    });

    it('should keep the header box ticked when every hearing on the page fits under the cap', async () => {
      await renderSelection([], 100);
      const emitted: boolean[] = [];
      fixture.componentInstance.toggleAll.subscribe(selected => emitted.push(selected));

      headerBox().click();
      await update(['a', 'b', 'c', 'd', 'e'], 100, true);

      expect(emitted).toEqual([true]);
      expect(headerBox().checked).toBe(true);
    });

    describe('partly selected groups', () => {
      const mixed = (inputs: HTMLInputElement[]) => inputs.map(box => box.indeterminate);

      it('should show a section and the page as partly selected when only some cases are', async () => {
        await renderSelection(['a', 'd'], 100);

        expect(mixed(sectionBoxes())).toEqual([true, true]);
        expect(sectionBoxes().map(box => box.checked)).toEqual([false, false]);
        expect(headerBox().indeterminate).toBe(true);
      });

      it('should show a fully selected section as ticked, not partly selected', async () => {
        await renderSelection(['a', 'b', 'c'], 100);

        expect(mixed(sectionBoxes())).toEqual([false, false]);
        expect(sectionBoxes()[0].checked).toBe(true);
        expect(headerBox().indeterminate).toBe(true);
      });

      it('should show nothing partly selected when no case, or every case, is selected', async () => {
        await renderSelection([], 100);
        expect(mixed(sectionBoxes())).toEqual([false, false]);
        expect(headerBox().indeterminate).toBe(false);

        await update(['a', 'b', 'c', 'd', 'e'], 100, true);
        expect(mixed(sectionBoxes())).toEqual([false, false]);
        expect(headerBox().indeterminate).toBe(false);
      });

      it('should show a section as partly selected when the cap stops it selecting every case', async () => {
        await renderSelection(['d'], 3);

        sectionBoxes()[0].click();
        await update(['d', 'a', 'b'], 3);

        expect(sectionBoxes()[0].checked).toBe(false);
        expect(sectionBoxes()[0].indeterminate).toBe(true);
        expect(headerBox().indeterminate).toBe(true);
      });

      it('should select the rest of a partly selected section from the keyboard', async () => {
        await renderSelection(['a'], 100);
        const emitted: unknown[] = [];
        fixture.componentInstance.toggleSection.subscribe(event => emitted.push(event));
        const box = sectionBoxes()[0];
        box.focus();

        // Space on a focused checkbox is delivered as a click
        box.click();
        await update(['a', 'b', 'c'], 100);

        expect(emitted).toEqual([{ hearingIds: ['a', 'b', 'c'], selected: true }]);
        expect(sectionBoxes()[0].indeterminate).toBe(false);
        expect(sectionBoxes()[0].checked).toBe(true);
        expect(document.activeElement).toBe(sectionBoxes()[0]);
      });

      it('should show the header box as partly selected again after a click the cap limited', async () => {
        await renderSelection(['a'], 3);

        // the browser clears the partly selected state on a click
        headerBox().click();
        await update(['a', 'b', 'c'], 3, false);

        expect(headerBox().checked).toBe(false);
        expect(headerBox().indeterminate).toBe(true);
      });
    });
  });
});
