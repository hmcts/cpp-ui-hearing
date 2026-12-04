import { HttpErrorResponse } from '@angular/common/http';
import {
  groupHearingsIntoSections,
  SEARCH_ERROR_MESSAGES,
  sortForDisplay,
  toBulkResultingHearing,
  toDefendantName,
  toSearchError,
  toSearchErrorMessage,
  toSearchResult,
  toSectionHeading,
  updateHearingsSelection
} from '../bulk-resulting.helper';
import {
  BulkResultingApiHearing,
  BulkResultingHearing,
  BulkResultingHearingGroup,
  BulkResultingHearingsResponse
} from '../../model';

const apiHearing = (overrides: Partial<BulkResultingApiHearing> = {}): BulkResultingApiHearing => ({
  hearingId: 'h1',
  hearingType: 'Enforcement',
  businessType: 'ENF_AUTO',
  failedToShare: false,
  defendantName: 'Alan TESTENFONE',
  firstName: 'Alan',
  lastName: 'TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offenceTitles: ['Referral by fines officer to court'],
  cases: [{ caseId: 'c1', urn: 'ENF30110001', defendants: [] }],
  ...overrides
});

const group = (overrides: Partial<BulkResultingHearingGroup> = {}): BulkResultingHearingGroup => ({
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  hearings: [],
  ...overrides
});

const hearing = (
  id: string,
  courtRoomId: string,
  failedToShare = false,
  courtRoomName = `Name of ${courtRoomId}`
): BulkResultingHearing => ({
  id,
  hearingDate: '2024-08-13',
  courtRoomId,
  courtRoomName,
  failedToShare,
  defendantName: id,
  isOrganisation: false,
  offences: [],
  cases: []
});

describe('bulk resulting helper', () => {
  describe('toDefendantName', () => {
    it('should join the first and last name of a person', () => {
      expect(toDefendantName(apiHearing())).toBe('Alan TESTENFONE');
    });

    it('should show the organisation name without "(C)"', () => {
      expect(
        toDefendantName(
          apiHearing({
            firstName: undefined,
            lastName: undefined,
            organisationName: 'ACME Ltd',
            defendantName: 'ACME Ltd (C)'
          })
        )
      ).toBe('ACME Ltd');
    });

    it('should use the last name alone when there is no first name', () => {
      expect(toDefendantName(apiHearing({ firstName: undefined }))).toBe('TESTENFONE');
    });

    it('should fall back to the display name, stripping "(C)", when no name parts are sent', () => {
      expect(
        toDefendantName(
          apiHearing({ firstName: undefined, lastName: undefined, defendantName: 'ACME Ltd (C)' })
        )
      ).toBe('ACME Ltd');
    });
  });

  describe('toBulkResultingHearing', () => {
    it('should map a contract 0.2.0 row with its group', () => {
      expect(toBulkResultingHearing(group(), apiHearing())).toEqual({
        id: 'h1',
        hearingDate: '2024-08-13',
        courtRoomId: 'room-1',
        courtRoomName: 'Courtroom 1',
        businessType: 'ENF_AUTO',
        hearingType: 'Enforcement',
        failedToShare: false,
        defendantName: 'Alan TESTENFONE',
        isOrganisation: false,
        dateOfBirth: '1975-03-14',
        accountNumber: '0100100001C',
        urn: 'ENF30110001',
        offences: ['Referral by fines officer to court'],
        cases: [{ caseId: 'c1', urn: 'ENF30110001', defendants: [] }]
      });
    });

    it('should carry the business type code the service sends', () => {
      expect(
        toBulkResultingHearing(group(), apiHearing({ businessType: 'ENF' })).businessType
      ).toBe('ENF');
    });

    it('should drop the date of birth for an organisation', () => {
      const mapped = toBulkResultingHearing(
        group(),
        apiHearing({ organisationName: 'ACME Ltd', dateOfBirth: '1975-03-14' })
      );
      expect(mapped.isOrganisation).toBe(true);
      expect(mapped.dateOfBirth).toBeUndefined();
    });

    it('should keep the failedToShare flag', () => {
      expect(
        toBulkResultingHearing(group(), apiHearing({ failedToShare: true })).failedToShare
      ).toBe(true);
    });
  });

  describe('toSearchResult', () => {
    it('should flatten the groups in server order and keep the counts', () => {
      const response: BulkResultingHearingsResponse = {
        page: 1,
        pageSize: 100,
        totalPages: 3,
        totalMatched: 237,
        displayedCount: 3,
        inFlightCount: 4,
        groups: [
          group({
            courtRoomId: 'room-2',
            courtRoomName: 'Courtroom 2',
            hearings: [apiHearing({ hearingId: 'f1', failedToShare: true })]
          }),
          group({
            hearings: [apiHearing({ hearingId: 'a' }), apiHearing({ hearingId: 'b' })]
          })
        ]
      };

      const result = toSearchResult(response);

      expect(result.hearings.map(h => h.id)).toEqual(['f1', 'a', 'b']);
      expect(result.hearings[0].courtRoomName).toBe('Courtroom 2');
      expect(result).toEqual(
        expect.objectContaining({
          totalPages: 3,
          totalMatched: 237,
          displayedCount: 3,
          inFlightCount: 4
        })
      );
    });

    it('should return an empty result when nothing matches', () => {
      expect(
        toSearchResult({
          page: 1,
          pageSize: 100,
          totalPages: 0,
          totalMatched: 0,
          displayedCount: 0,
          inFlightCount: 0,
          groups: []
        })
      ).toEqual({
        hearings: [],
        totalPages: 0,
        totalMatched: 0,
        displayedCount: 0,
        inFlightCount: 0
      });
    });
  });

  describe('groupHearingsIntoSections', () => {
    it('should put every leading failed row under one section, whatever the courtroom', () => {
      const sections = groupHearingsIntoSections([
        hearing('f1', 'room-2', true),
        hearing('f2', 'room-1', true),
        hearing('f3', 'room-2', true),
        hearing('a', 'room-1')
      ]);

      expect(sections).toHaveLength(2);
      expect(sections[0].failedToShare).toBe(true);
      expect(sections[0].hearings.map(h => h.id)).toEqual(['f1', 'f2', 'f3']);
      expect(sections[1].failedToShare).toBe(false);
      expect(sections[1].hearings.map(h => h.id)).toEqual(['a']);
    });

    it('should keep the server order and start a section when the courtroom changes', () => {
      const sections = groupHearingsIntoSections([
        hearing('a', 'room-2'),
        hearing('b', 'room-2'),
        hearing('c', 'room-1')
      ]);

      expect(sections.map(s => s.courtRoomName)).toEqual(['Name of room-2', 'Name of room-1']);
      expect(sections.map(s => s.hearings.map(h => h.id))).toEqual([['a', 'b'], ['c']]);
    });

    it('should give every section a unique key', () => {
      const sections = groupHearingsIntoSections([
        hearing('f1', 'room-1', true),
        hearing('a', 'room-1'),
        hearing('b', 'room-2'),
        hearing('c', 'room-1')
      ]);

      const keys = sections.map(s => s.key);
      expect(new Set(keys).size).toBe(keys.length);
    });

    it('should return no sections for no hearings', () => {
      expect(groupHearingsIntoSections([])).toEqual([]);
    });
  });

  describe('sortForDisplay', () => {
    it('should put failed rows first, then group by courtroom, keeping the order within a room', () => {
      const sorted = sortForDisplay([
        hearing('a', 'room-1'),
        hearing('b', 'room-2'),
        hearing('f1', 'room-2', true),
        hearing('c', 'room-1'),
        hearing('f2', 'room-1', true)
      ]);

      expect(sorted.map(h => h.id)).toEqual(['f1', 'f2', 'a', 'c', 'b']);
    });

    it('should not change the array it is given', () => {
      const hearings = [hearing('b', 'room-2'), hearing('a', 'room-1')];
      sortForDisplay(hearings);
      expect(hearings.map(h => h.id)).toEqual(['b', 'a']);
    });
  });

  describe('toSectionHeading', () => {
    it('should show the date and courtroom', () => {
      const [section] = groupHearingsIntoSections([hearing('a', 'room-1', false, 'Courtroom 1')]);
      expect(toSectionHeading(section)).toBe('13/08/2024: Courtroom 1');
    });

    it('should show the date and "Failed to share" for the failed group', () => {
      const [section] = groupHearingsIntoSections([hearing('a', 'room-1', true, 'Courtroom 1')]);
      expect(toSectionHeading(section)).toBe('13/08/2024: Failed to share');
    });

    it('should show "-" when the courtroom has no name', () => {
      const [section] = groupHearingsIntoSections([
        { ...hearing('a', 'room-1'), courtRoomName: undefined }
      ]);
      expect(toSectionHeading(section)).toBe('13/08/2024: -');
    });
  });

  describe('toSearchError', () => {
    it('should read the status and the problem code from a parsed body', () => {
      const error = new HttpErrorResponse({
        status: 422,
        error: { status: 422, code: 'TOO_MANY_RESULTS' }
      });
      expect(toSearchError(error)).toEqual({ status: 422, code: 'TOO_MANY_RESULTS' });
    });

    it('should read the problem code from a text body', () => {
      const error = new HttpErrorResponse({
        status: 400,
        error: JSON.stringify({ code: 'HEARING_DATE_OUT_OF_RANGE' })
      });
      expect(toSearchError(error)).toEqual({ status: 400, code: 'HEARING_DATE_OUT_OF_RANGE' });
    });

    it('should leave the code out when the body is not a problem', () => {
      expect(toSearchError(new HttpErrorResponse({ status: 503, error: 'Service down' }))).toEqual({
        status: 503
      });
    });

    it('should treat an error without a status as status 0', () => {
      expect(toSearchError(new Error('boom'))).toEqual({ status: 0 });
    });
  });

  describe('toSearchErrorMessage', () => {
    it('should return null when there is no error', () => {
      expect(toSearchErrorMessage(null)).toBeNull();
    });

    it.each([
      ['HEARING_DATE_OUT_OF_RANGE', SEARCH_ERROR_MESSAGES.HEARING_DATE_OUT_OF_RANGE],
      ['BUSINESS_TYPE_NOT_ALLOWED', SEARCH_ERROR_MESSAGES.BUSINESS_TYPE_NOT_ALLOWED],
      ['INVALID_FILTER', SEARCH_ERROR_MESSAGES.INVALID_FILTER],
      [undefined, SEARCH_ERROR_MESSAGES.INVALID_FILTER]
    ])('should give a message for a 400 with code %s', (code, message) => {
      expect(toSearchErrorMessage({ status: 400, code })).toBe(message);
    });

    it('should ask the user to narrow the search for a 422', () => {
      expect(toSearchErrorMessage({ status: 422, code: 'TOO_MANY_RESULTS' })).toBe(
        SEARCH_ERROR_MESSAGES.TOO_MANY_RESULTS
      );
    });

    it.each([401, 403])('should tell the user they lack permission for %s', status => {
      expect(toSearchErrorMessage({ status })).toBe(SEARCH_ERROR_MESSAGES.NOT_PERMITTED);
    });

    it.each([500, 502, 503, 0])('should report the service as unavailable for %s', status => {
      expect(toSearchErrorMessage({ status })).toBe(SEARCH_ERROR_MESSAGES.UNAVAILABLE);
    });

    it('should give a distinct message for each kind of failure', () => {
      const messages = new Set([
        toSearchErrorMessage({ status: 400, code: 'INVALID_FILTER' }),
        toSearchErrorMessage({ status: 422, code: 'TOO_MANY_RESULTS' }),
        toSearchErrorMessage({ status: 403 }),
        toSearchErrorMessage({ status: 503 })
      ]);
      expect(messages.size).toBe(4);
    });
  });

  describe('updateHearingsSelection', () => {
    it('should add hearings in the order given until the cap is reached', () => {
      expect(updateHearingsSelection(['x'], ['a', 'b', 'c'], true, 3)).toEqual(['x', 'a', 'b']);
    });

    it('should add nothing when the selection is already at the cap', () => {
      expect(updateHearingsSelection(['x', 'y'], ['a'], true, 2)).toEqual(['x', 'y']);
    });

    it('should remove only the hearings given, whatever the cap', () => {
      expect(updateHearingsSelection(['x', 'a', 'y'], ['a', 'z'], false, 1)).toEqual(['x', 'y']);
    });

    it('should not change the array it is given', () => {
      const selected = ['x'];
      updateHearingsSelection(selected, ['a'], true, 5);
      expect(selected).toEqual(['x']);
    });
  });
});
