import { createSelector } from '@ngrx/store';
import { HearingDayCustodialEstablishment } from '../model';
import { AppState } from '../reducers';
import { getSelectedHearingDate } from './hearing';

/** Establishment names for one hearing day, keyed by the person id the BE sends. */
export type CustodialEstablishmentsForDay = Readonly<Record<string, string>>;

export const getHearingDayCustodialEstablishments = (
  state: AppState
): HearingDayCustodialEstablishment[] | undefined =>
  state.hearings.current?.hearingDayCustodialEstablishments;

export const getCustodialEstablishmentsForSelectedDay = createSelector(
  getHearingDayCustodialEstablishments,
  getSelectedHearingDate,
  (rows, hearingDate) =>
    (rows ?? [])
      .filter(row => row.hearingDate === hearingDate)
      .reduce<CustodialEstablishmentsForDay>(
        (byPersonId, { personId, establishment }) => ({ ...byPersonId, [personId]: establishment }),
        {}
      )
);
