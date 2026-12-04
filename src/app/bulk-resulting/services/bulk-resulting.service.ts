import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  BulkResultingFilters,
  BulkResultingHearing,
  BulkResultingHearingsResponse
} from '../model';

@Injectable({ providedIn: 'root' })
export class BulkResultingService {
  constructor(private api: CppHttp) {}

  getHearings(
    filterOptions: BulkResultingFilters
  ): Observable<{ hearings: BulkResultingHearing[]; totalPages: number; totalMatched: number }> {
    let params = new HttpParams()
      .set('ouCode', filterOptions.courtCentre?.oucode ?? '')
      .set('hearingDate', filterOptions.hearingDate ?? '');

    if (filterOptions.courtRoomId) {
      params = params.set('courtRoomId', filterOptions.courtRoomId);
    }
    if (filterOptions.businessType) {
      params = params.set('businessType', filterOptions.businessType);
    }
    if (filterOptions.courtSession) {
      params = params.set('session', filterOptions.courtSession);
    }
    if (filterOptions.pageNumber) {
      params = params.set('page', filterOptions.pageNumber);
    }

    return this.api
      .query<BulkResultingHearingsResponse>({
        url: '/bulkresulting/hearings',
        requestType: 'application/json',
        params
      })
      .pipe(
        map(res => ({
          hearings: res.groups.reduce<BulkResultingHearing[]>(
            (hearings, group) =>
              hearings.concat(
                group.hearings.map(hearing => ({
                  id: hearing.hearingId,
                  hearingDate: group.hearingDate,
                  courtRoomId: group.courtRoomId,
                  courtRoomName: group.courtRoomName,
                  hearingType: hearing.hearingType,
                  defendantName: hearing.defendantName,
                  dateOfBirth: hearing.dateOfBirth,
                  accountNumber: hearing.accountNumber,
                  urn: hearing.urn,
                  offences: hearing.offenceTitles
                }))
              ),
            []
          ),
          totalPages: res.totalPages,
          totalMatched: res.totalMatched
        }))
      );
  }
}
