import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { RotaBusinessType } from '@cpp/reference-data';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  BulkResultEnforcementFilters,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingsResponse
} from '../model';

@Injectable({ providedIn: 'root' })
export class BulkResultEnforcementService {
  constructor(private api: CppHttp) {}

  getHearings(filterOptions: BulkResultEnforcementFilters): Observable<{
    hearings: BulkResultEnforcementHearing[];
    totalPages: number;
    totalMatched: number;
  }> {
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
      .query<BulkResultEnforcementHearingsResponse>({
        url: '/bulkresulting/hearings',
        requestType: 'application/json',
        params
      })
      .pipe(
        map(res => ({
          hearings: res.groups.reduce<BulkResultEnforcementHearing[]>(
            (hearings, group) =>
              hearings.concat(
                group.hearings.map(hearing => ({
                  id: hearing.hearingId,
                  caseId: hearing.cases[0]?.caseId ?? '',
                  hearingDate: group.hearingDate,
                  courtRoomId: group.courtRoomId,
                  courtRoomName: group.courtRoomName,
                  hearingType: hearing.hearingType,
                  businessType: hearing.businessType,
                  defendantName: hearing.defendantName,
                  dateOfBirth: hearing.dateOfBirth,
                  accountNumber: hearing.accountNumber,
                  urn: hearing.urn,
                  offences: hearing.offenceTitles,
                  failedToShare: hearing.failedToShare
                }))
              ),
            []
          ),
          totalPages: res.totalPages,
          totalMatched: res.totalMatched
        }))
      );
  }

  getBusinessTypes(): Observable<RotaBusinessType[]> {
    const params = new HttpParams().set('jurisdiction', 'ALL').set('bulkResulting', 'true');

    return this.api
      .query<{ rotaBusinessTypes: RotaBusinessType[] }>({
        url: '/referencedata-query-api/query/api/rest/referencedata/rota-business-types',
        requestType: 'application/vnd.referencedata.query.rota-business-types+json',
        params
      })
      .pipe(map(res => res.rotaBusinessTypes));
  }
}
