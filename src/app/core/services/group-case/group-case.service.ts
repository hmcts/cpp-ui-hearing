import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CppHttp } from '@cpp/core';
import { Observable } from 'rxjs';
import { GroupCaseResultingIntentsResponse } from '../../model/group-case-resulting-intent';

@Injectable({ providedIn: 'root' })
export class GroupCaseService {
  private readonly http = inject(CppHttp);

  getResultingIntents(groupIds: string[]): Observable<GroupCaseResultingIntentsResponse> {
    return this.http.query<GroupCaseResultingIntentsResponse>({
      url: '/casemanagement-service/groupcases/resultintent',
      requestType: 'application/json',
      // lightweight lookup: don't drive the global pending-request indicator
      background: true,
      params: new HttpParams().set('groupIds', groupIds.join(','))
    });
  }
}
