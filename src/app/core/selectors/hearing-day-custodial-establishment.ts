import { createSelector } from '@ngrx/store';
import { fromPairs } from 'lodash-es';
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
  (defendants, applications): CustodialEstablishmentsForDay =>
    fromPairs([
      ...defendants.map(({ id, personDefendant }) => [
        id,
        personDefendant?.custodialEstablishment?.name
      ]),
      ...applications.map(({ subject, masterDefendant }) => [
        subject.id,
        masterDefendant?.personDefendant?.custodialEstablishment?.name
      ])
    ])
);

/** The establishment recorded for the selected day, otherwise the person's default one. */
export const getCustodialEstablishmentsForSelectedDay = createSelector(
  getDefaultCustodialEstablishments,
  getHearingDayCustodialEstablishments,
  getSelectedHearingDate,
  (defaults, rows, hearingDate): CustodialEstablishmentsForDay => ({
    ...defaults,
    ...fromPairs(
      (rows ?? [])
        .filter(row => row.hearingDate === hearingDate)
        .map(({ personId, establishment }) => [personId, establishment])
    )
  })
);
