import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { RotaBusinessType } from '@cpp/reference-data';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  BatchSubmission,
  BatchSubmitted,
  BulkResultEnforcementFilters,
  BulkResultEnforcementHearingsResponse,
  BulkResultEnforcementResultDefinitionsResponse,
  BulkResultingConfigResponse
} from '../model';

@Injectable({ providedIn: 'root' })
export class BulkResultEnforcementService {
  constructor(private api: CppHttp) {}

  getHearings(
    filterOptions: BulkResultEnforcementFilters
  ): Observable<BulkResultEnforcementHearingsResponse> {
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

    return this.api.query<BulkResultEnforcementHearingsResponse>({
      url: '/bulkresulting/hearings',
      requestType: 'application/json',
      params
    });
  }

  getBulkResultEnforcemenrtResultDefinitions(
    hearingDate: string
  ): Observable<BulkResultEnforcementResultDefinitionsResponse> {
    const params = new HttpParams()
      .set('resultDefinitionGroup', 'bulkResulting')
      .set('on', hearingDate);

    return this.api.query<BulkResultEnforcementResultDefinitionsResponse>({
      url: '/referencedata-query-api/query/api/rest/referencedata/result-definitions',
      requestType: 'application/vnd.referencedata.query-result-definitions-for-bulk-resulting+json',
      params
    });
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

  getConfig(): Observable<BulkResultingConfigResponse> {
    return this.api.query<BulkResultingConfigResponse>({
      url: '/bulkresulting/config',
      requestType: 'application/json'
    });
  }

  submitBatch(body: BatchSubmission): Observable<BatchSubmitted> {
    return this.api.command({
      url: '/bulkresulting/batches',
      requestType: 'application/json',
      body
    });
  }
}
