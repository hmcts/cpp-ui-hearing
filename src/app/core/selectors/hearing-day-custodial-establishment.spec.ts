import { AppState } from '../reducers';
import { HearingDayCustodialEstablishment, HearingDetail } from '../model';
import {
  getCustodialEstablishmentsForSelectedDay,
  getHearingDayCustodialEstablishments
} from './hearing-day-custodial-establishment';

const DAY_1 = '2026-12-09';
const DAY_2 = '2026-12-10';
const DAY_3 = '2026-12-11';

const hearing = {
  id: 'hearing-1',
  hearingDays: [{ sittingDay: `${DAY_1}T10:00:00.000Z` }]
} as unknown as HearingDetail;

const row = (personId: string, hearingDate: string, establishment: string) =>
  ({ personId, hearingDate, establishment } as HearingDayCustodialEstablishment);

const forDay = (rows: HearingDayCustodialEstablishment[], hearingDate: string) =>
  getCustodialEstablishmentsForSelectedDay.projector(rows, hearingDate);

describe('hearing day custodial establishment selectors', () => {
  describe('getCustodialEstablishmentsForSelectedDay', () => {
    it('should return nothing when the hearing has no per-day establishments', () => {
      expect(forDay(undefined, DAY_1)).toEqual({});
      expect(forDay([], DAY_1)).toEqual({});
    });

    it('should return the same empty map each time, so nothing re-renders', () => {
      expect(forDay([], DAY_1)).toBe(forDay(undefined, DAY_2));
    });

    it('should return nothing without a selected day', () => {
      expect(forDay([row('defendant-a', DAY_1, 'HMP Brixton')], null)).toEqual({});
    });

    it('should key the selected day rows by the person id the BE sends', () => {
      const rows = [
        row('defendant-a', DAY_2, 'HMP Pentonville'),
        row('defendant-b', DAY_2, 'HMP Wandsworth'),
        row('subject-c', DAY_2, 'HMP Holloway')
      ];

      expect(forDay(rows, DAY_2)).toEqual({
        'defendant-a': 'HMP Pentonville',
        'defendant-b': 'HMP Wandsworth',
        'subject-c': 'HMP Holloway'
      });
    });

    it('should keep only the rows for the selected day', () => {
      const rows = [
        row('defendant-a', DAY_1, 'HMP Brixton'),
        row('defendant-a', DAY_2, 'HMP Pentonville'),
        row('defendant-a', DAY_3, 'HMP Durham')
      ];

      expect(forDay(rows, DAY_1)).toEqual({ 'defendant-a': 'HMP Brixton' });
      expect(forDay(rows, DAY_3)).toEqual({ 'defendant-a': 'HMP Durham' });
    });

    it('should return nothing for a day before the shared day', () => {
      const rows = [
        row('defendant-a', DAY_2, 'HMP Pentonville'),
        row('defendant-a', DAY_3, 'HMP Pentonville')
      ];

      expect(forDay(rows, DAY_1)).toEqual({});
    });
  });

  describe('from the store', () => {
    const rows = [
      row('defendant-a', DAY_1, 'HMP Brixton'),
      row('defendant-a', DAY_2, 'HMP Pentonville')
    ];
    const state = (selectedHearingDate: string | null) =>
      ({
        hearings: {
          selectedHearingDate,
          current: { hearing, hearingDayCustodialEstablishments: rows }
        }
      } as unknown as AppState);

    it('should read the rows from the hearing response', () => {
      expect(getHearingDayCustodialEstablishments(state(DAY_1))).toBe(rows);
    });

    it('should use the selected hearing day', () => {
      expect(getCustodialEstablishmentsForSelectedDay(state(DAY_2))).toEqual({
        'defendant-a': 'HMP Pentonville'
      });
    });

    it('should use the first hearing day when none is selected yet', () => {
      expect(getCustodialEstablishmentsForSelectedDay(state(null))).toEqual({
        'defendant-a': 'HMP Brixton'
      });
    });
  });
});
