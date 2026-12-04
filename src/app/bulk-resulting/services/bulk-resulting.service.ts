import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  BulkResultingConfig,
  BulkResultingFilters,
  BulkResultingHearingsResponse,
  BulkResultingSearchResult
} from '../model';
import { toSearchResult } from '../utils/bulk-resulting.helper';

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
}
