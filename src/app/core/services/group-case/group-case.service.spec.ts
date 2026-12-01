import { TestBed } from '@angular/core/testing';
import { CppHttp } from '@cpp/core';
import { of } from 'rxjs';
import { GroupCaseService } from './group-case.service';

describe('GroupCaseService', () => {
  let service: GroupCaseService;
  let http: { query: jest.Mock };

  beforeEach(() => {
    http = { query: jest.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: CppHttp, useValue: http }, GroupCaseService]
    });
    service = TestBed.inject(GroupCaseService);
  });

  it('should query the resulting intents of the given group cases', done => {
    const response = { groupCases: [{ groupId: 'group-1', resultingIntent: 'ADJOURN' }] };
    http.query.mockReturnValue(of(response));

    service.getResultingIntents(['group-1', 'group-2']).subscribe(result => {
      expect(result).toEqual(response);
      done();
    });

    const options = http.query.mock.calls[0][0];
    expect(options.url).toBe('/casemanagement-service/groupcases/resultintent');
    expect(options.requestType).toBe('application/json');
    expect(options.params.get('groupIds')).toBe('group-1,group-2');
    expect(options.background).toBe(true);
  });
});
