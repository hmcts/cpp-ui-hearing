import { Injectable } from '@angular/core';
import { HttpHeaders, HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { v4 as uuid } from 'uuid';
import {
  BatchSubmission,
  BatchSubmitted,
  BULK_RESULT_DEFINITION_GROUP,
  BulkResultDefinition,
  BulkResultingConfig,
  BulkResultingFilters,
  BulkResultingHearingsResponse,
  BulkResultingSearchResult,
  ReferenceDataResultDefinitionsResponse
} from '../model';
import { toSearchResult } from '../utils/bulk-resulting.helper';
import { toBulkResultDefinitions } from '../utils/bulk-result-definitions.helper';

const CLIENT_CORRELATION_ID_HEADER = 'CPPCLIENTCORRELATIONID';

@Injectable({ providedIn: 'root' })
export class BulkResultingService {
  constructor(private api: CppHttp) {}

  getHearings(filterOptions: BulkResultingFilters): Observable<BulkResultingSearchResult> {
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
      .pipe(map(toSearchResult));
  }

  getConfig(): Observable<BulkResultingConfig> {
    return this.api.query<BulkResultingConfig>({
      url: '/bulkresulting/config',
      requestType: 'application/json'
    });
  }

  /**
   * The results that can be applied in bulk on the hearing date. Reference data filters on
   * the result definition group; the same rule is applied here, so a reference data
   * release without the filter does not offer every result. AECB is left out (CRA-416).
   */
  getResultDefinitions(hearingDate: string): Observable<BulkResultDefinition[]> {
    return this.api
      .query<ReferenceDataResultDefinitionsResponse>({
        url: '/referencedata-query-api/query/api/rest/referencedata/result-definitions',
        requestType: 'application/vnd.referencedata.query-result-definitions+json',
        params: new HttpParams()
          .set('on', hearingDate)
          .set('resultDefinitionGroup', BULK_RESULT_DEFINITION_GROUP)
      })
      .pipe(map(toBulkResultDefinitions));
  }

  /**
   * Submits a batch for bulk resulting. The service answers 202 at once and shares the
   * results in the background. The command answers as text, so the body is parsed here.
   */
  submitBatch(submission: BatchSubmission): Observable<BatchSubmitted> {
    return this.api
      .command({
        url: '/bulkresulting/batches',
        requestType: 'application/json',
        body: submission,
        headers: new HttpHeaders().set(CLIENT_CORRELATION_ID_HEADER, uuid())
      })
      .pipe(map(response => JSON.parse(response.body) as BatchSubmitted));
  }
}
