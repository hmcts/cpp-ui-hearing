import { AppState } from '../reducers';
import {
  CourtApplication,
  Defendant,
  HearingDayCustodialEstablishment,
  HearingDetail
} from '../model';
import {
  custodialEstablishmentsForDay,
  findCustodialEstablishmentForDay,
  getCustodialEstablishmentsForSelectedDay,
  getHearingDayCustodialEstablishments
} from './hearing-day-custodial-establishment';

const DAY_1 = '2026-12-09';
const DAY_2 = '2026-12-10';
const DAY_3 = '2026-12-11';

const hearing = {
  id: 'hearing-1',
  hearingDays: [{ sittingDay: `${DAY_1}T10:00:00.000Z` }],
  prosecutionCases: [
    {
      id: 'case-1',
      defendants: [
        { id: 'case-1-defendant-a', masterDefendantId: 'master-a' },
        { id: 'case-1-defendant-b', masterDefendantId: 'master-b' }
      ]
    },
    {
      id: 'case-2',
      defendants: [{ id: 'case-2-defendant-a', masterDefendantId: 'master-a' }]
    }
  ],
  courtApplications: [
    {
      id: 'application-1',
      subject: { id: 'subject-c', masterDefendant: { masterDefendantId: 'master-c' } }
    },
    { id: 'application-2', subject: { id: 'subject-d' } }
  ]
} as unknown as HearingDetail;

const row = (personId: string, hearingDate: string, establishment: string) =>
  ({ personId, hearingDate, establishment } as HearingDayCustodialEstablishment);

const forDay = (
  rows: HearingDayCustodialEstablishment[],
  hearingDate: string,
  { prosecutionCases, courtApplications }: HearingDetail = hearing
) =>
  custodialEstablishmentsForDay(
    prosecutionCases.reduce((all, kase) => all.concat(kase.defendants), [] as Defendant[]),
    courtApplications as CourtApplication[],
    rows,
    hearingDate
  );

describe('hearing day custodial establishment selectors', () => {
  describe('custodialEstablishmentsForDay', () => {
    it('should return nothing when the hearing has no per-day establishments', () => {
      expect(forDay(undefined, DAY_1)).toEqual({});
      expect(forDay([], DAY_1)).toEqual({});
    });

    it('should return nothing without a selected day', () => {
      expect(forDay([row('case-1-defendant-a', DAY_1, 'HMP Brixton')], null)).toEqual({});
    });

    it('should keep only the rows for the selected day', () => {
      const rows = [
        row('case-1-defendant-a', DAY_1, 'HMP Brixton'),
        row('case-1-defendant-a', DAY_2, 'HMP Pentonville'),
        row('case-1-defendant-a', DAY_3, 'HMP Pentonville')
      ];

      expect(forDay(rows, DAY_1)).toEqual({
        'case-1-defendant-a': 'HMP Brixton',
        'master-a': 'HMP Brixton'
      });
      expect(forDay(rows, DAY_3)).toEqual({
        'case-1-defendant-a': 'HMP Pentonville',
        'master-a': 'HMP Pentonville'
      });
    });

    it('should key each defendant by their own ids only', () => {
      const rows = [
        row('case-1-defendant-a', DAY_2, 'HMP Pentonville'),
        row('case-1-defendant-b', DAY_2, 'HMP Wandsworth')
      ];

      expect(forDay(rows, DAY_2)).toEqual({
        'case-1-defendant-a': 'HMP Pentonville',
        'master-a': 'HMP Pentonville',
        'case-1-defendant-b': 'HMP Wandsworth',
        'master-b': 'HMP Wandsworth'
      });
    });

    it('should find a defendant on another case through their master defendant id', () => {
      const rows = [row('case-2-defendant-a', DAY_2, 'HMP Belmarsh')];

      expect(forDay(rows, DAY_2)).toEqual({
        'case-2-defendant-a': 'HMP Belmarsh',
        'master-a': 'HMP Belmarsh'
      });
    });

    it('should key an application subject by subject id and master defendant id', () => {
      const rows = [row('subject-c', DAY_2, 'HMP Holloway'), row('subject-d', DAY_2, 'HMP Durham')];

      expect(forDay(rows, DAY_2)).toEqual({
        'subject-c': 'HMP Holloway',
        'master-c': 'HMP Holloway',
        'subject-d': 'HMP Durham'
      });
    });

    it('should prefer the first case defendant row when one person has several', () => {
      const appliedHearing = {
        ...hearing,
        courtApplications: [
          {
            id: 'application-3',
            subject: { id: 'subject-a', masterDefendant: { masterDefendantId: 'master-a' } }
          }
        ]
      } as unknown as HearingDetail;
      const rows = [
        row('subject-a', DAY_2, 'HMP Holloway'),
        row('case-2-defendant-a', DAY_2, 'HMP Belmarsh'),
        row('case-1-defendant-a', DAY_2, 'HMP Pentonville')
      ];

      expect(forDay(rows, DAY_2, appliedHearing)).toEqual({
        'case-1-defendant-a': 'HMP Pentonville',
        'case-2-defendant-a': 'HMP Belmarsh',
        'subject-a': 'HMP Holloway',
        'master-a': 'HMP Pentonville'
      });
    });

    it('should ignore rows for people who are not on the hearing', () => {
      expect(forDay([row('someone-else', DAY_1, 'HMP Leeds')], DAY_1)).toEqual({});
    });
  });

  describe('getCustodialEstablishmentsForSelectedDay', () => {
    const rows = [
      row('case-1-defendant-a', DAY_1, 'HMP Brixton'),
      row('case-1-defendant-a', DAY_2, 'HMP Pentonville')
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
        'case-1-defendant-a': 'HMP Pentonville',
        'master-a': 'HMP Pentonville'
      });
    });
  });

  describe('findCustodialEstablishmentForDay', () => {
    const establishments = { 'master-a': 'HMP Brixton', 'subject-d': 'HMP Durham' };

    it('should return the value for the first id that has one', () => {
      expect(findCustodialEstablishmentForDay(establishments, undefined, 'subject-d')).toBe(
        'HMP Durham'
      );
      expect(findCustodialEstablishmentForDay(establishments, 'master-a', 'subject-d')).toBe(
        'HMP Brixton'
      );
    });

    it('should return undefined when no id has a value', () => {
      expect(findCustodialEstablishmentForDay(establishments, 'master-b', null)).toBeUndefined();
      expect(findCustodialEstablishmentForDay({}, 'master-a')).toBeUndefined();
    });
  });
});
