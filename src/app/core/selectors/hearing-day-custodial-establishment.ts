import { createSelector } from '@ngrx/store';
import { CourtApplication, Defendant, HearingDayCustodialEstablishment } from '../model';
import { AppState } from '../reducers';
import {
  getDefendantsFromAllCases,
  getHearingCourtApplications,
  getSelectedHearingDate
} from './hearing';

/** Establishment names for one hearing day, keyed by person id and by master defendant id. */
export type CustodialEstablishmentsForDay = Readonly<Record<string, string>>;

export const getHearingDayCustodialEstablishments = (
  state: AppState
): HearingDayCustodialEstablishment[] | undefined =>
  state.hearings.current?.hearingDayCustodialEstablishments;

// One person can be on several cases, so a case defendant's row wins, then the first in hearing order.
export const custodialEstablishmentsForDay = (
  defendants: Defendant[],
  applications: CourtApplication[],
  rows: HearingDayCustodialEstablishment[],
  hearingDate: string
): CustodialEstablishmentsForDay => {
  const establishmentByPersonId = new Map(
    (rows ?? [])
      .filter(row => row.hearingDate === hearingDate)
      .map(row => [row.personId, row.establishment])
  );
  if (!establishmentByPersonId.size) {
    return {};
  }

  const people = [
    ...defendants.filter(Boolean).map(defendant => ({
      personId: defendant.id,
      masterDefendantId: defendant.masterDefendantId
    })),
    ...applications
      .filter(application => application.subject?.id)
      .map(application => ({
        personId: application.subject.id,
        masterDefendantId: application.subject.masterDefendant?.masterDefendantId
      }))
  ];

  return people.reduce<Record<string, string>>((byId, { personId, masterDefendantId }) => {
    const establishment = establishmentByPersonId.get(personId);
    if (establishment) {
      byId[personId] ??= establishment;
      if (masterDefendantId) {
        byId[masterDefendantId] ??= establishment;
      }
    }
    return byId;
  }, {});
};

export const getCustodialEstablishmentsForSelectedDay = createSelector(
  getDefendantsFromAllCases,
  getHearingCourtApplications,
  getHearingDayCustodialEstablishments,
  getSelectedHearingDate,
  custodialEstablishmentsForDay
);

/** The establishment for the first of `ids` that has one on the day. */
export const findCustodialEstablishmentForDay = (
  establishments: CustodialEstablishmentsForDay,
  ...ids: string[]
): string | undefined => ids.map(id => id && establishments[id]).find(Boolean);
