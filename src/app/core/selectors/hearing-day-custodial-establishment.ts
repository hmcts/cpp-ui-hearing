import { createSelector } from '@ngrx/store';
import { HearingDayCustodialEstablishment } from '../model';
import { AppState } from '../reducers';
import { getFilteredApplications } from './application';
import { getCasesAndApplicationsGroupedByDefendant, getSelectedHearingDate } from './hearing';

/** Establishment names for one hearing day, keyed by case defendant id or application subject id. */
export type CustodialEstablishmentsForDay = Readonly<Record<string, string>>;

export const getHearingDayCustodialEstablishments = (
  state: AppState
): HearingDayCustodialEstablishment[] | undefined =>
  state.hearings.current?.hearingDayCustodialEstablishments;

/** The establishments held on the defendants and application subjects, the same for every hearing day. */
export const getDefaultCustodialEstablishments = createSelector(
  getCasesAndApplicationsGroupedByDefendant,
  getFilteredApplications,
  (defendants, applications) =>
    [
      ...defendants.map(({ id, personDefendant }) => ({ id, personDefendant })),
      ...applications.map(({ subject, masterDefendant }) => ({
        id: subject.id,
        personDefendant: masterDefendant?.personDefendant
      }))
    ].reduce<CustodialEstablishmentsForDay>((byPersonId, { id, personDefendant }) => {
      const name = personDefendant?.custodialEstablishment?.name;
      return name ? { ...byPersonId, [id]: name } : byPersonId;
    }, {})
);

/** The establishment recorded for the selected day, otherwise the person's default one. */
export const getCustodialEstablishmentsForSelectedDay = createSelector(
  getDefaultCustodialEstablishments,
  getHearingDayCustodialEstablishments,
  getSelectedHearingDate,
  (defaults, rows, hearingDate) =>
    (rows ?? [])
      .filter(row => row.hearingDate === hearingDate)
      .reduce<CustodialEstablishmentsForDay>(
        (byPersonId, { personId, establishment }) => ({ ...byPersonId, [personId]: establishment }),
        defaults
      )
);
