import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { GroupCaseService, GroupCaseResultingIntentsResponse } from '../../core';
import { ResultingIntentComponentStore } from './resulting-intent-store';

describe('ResultingIntentComponentStore', () => {
  let store: ResultingIntentComponentStore;
  let getResultingIntents: jest.Mock;

  const response = (groupId: string, resultingIntent: string) =>
    ({ groupCases: [{ groupId, resultingIntent }] } as GroupCaseResultingIntentsResponse);

  beforeEach(() => {
    getResultingIntents = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        ResultingIntentComponentStore,
        { provide: GroupCaseService, useValue: { getResultingIntents } }
      ]
    });
    store = TestBed.inject(ResultingIntentComponentStore);
  });

  it('should load the resulting intent of the selected group', () => {
    getResultingIntents.mockReturnValue(of(response('group-1', 'ADJOURN')));

    store.selectGroup('group-1');

    expect(getResultingIntents).toHaveBeenCalledWith(['group-1']);
    expect(store.resultingIntent()).toBe('ADJOURN');
  });

  it('should refresh the same group without hiding the current resulting intent', () => {
    const refresh$ = new Subject<GroupCaseResultingIntentsResponse>();
    getResultingIntents
      .mockReturnValueOnce(of(response('group-1', 'GRANT')))
      .mockReturnValueOnce(refresh$);

    store.selectGroup('group-1');
    store.selectGroup('group-1');

    expect(getResultingIntents).toHaveBeenCalledTimes(2);
    expect(store.resultingIntent()).toBe('GRANT');

    refresh$.next(response('group-1', 'ADJOURN'));

    expect(store.resultingIntent()).toBe('ADJOURN');
  });

  it('should retry when the same group is selected again after a failed load', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    getResultingIntents
      .mockReturnValueOnce(throwError(() => new Error('500')))
      .mockReturnValueOnce(of(response('group-1', 'WITHDRAW')));

    store.selectGroup('group-1');

    expect(store.resultingIntent()).toBeNull();

    store.selectGroup('group-1');

    expect(getResultingIntents).toHaveBeenCalledTimes(2);
    expect(store.resultingIntent()).toBe('WITHDRAW');
    warn.mockRestore();
  });

  it('should ignore the response of a previously selected group', () => {
    const first$ = new Subject<GroupCaseResultingIntentsResponse>();
    const second$ = new Subject<GroupCaseResultingIntentsResponse>();
    getResultingIntents.mockReturnValueOnce(first$).mockReturnValueOnce(second$);

    store.selectGroup('group-1');
    store.selectGroup('group-2');
    first$.next(response('group-1', 'WITHDRAW'));

    expect(store.resultingIntent()).toBeNull();

    second$.next(response('group-2', 'ADJOURN'));

    expect(store.resultingIntent()).toBe('ADJOURN');
  });

  it('should reset the resulting intent while a different group is loading', () => {
    const second$ = new Subject<GroupCaseResultingIntentsResponse>();
    getResultingIntents
      .mockReturnValueOnce(of(response('group-1', 'GRANT')))
      .mockReturnValueOnce(second$);

    store.selectGroup('group-1');
    store.selectGroup('group-2');

    expect(store.resultingIntent()).toBeNull();
  });

  it('should have no resulting intent when the group is unknown', () => {
    getResultingIntents.mockReturnValue(of({ groupCases: [] }));

    store.selectGroup('group-1');

    expect(store.resultingIntent()).toBeNull();
  });

  it('should have no resulting intent and keep working when the request fails', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    getResultingIntents
      .mockReturnValueOnce(throwError(() => new Error('403')))
      .mockReturnValueOnce(of(response('group-2', 'GRANT')));

    store.selectGroup('group-1');

    expect(store.resultingIntent()).toBeNull();
    expect(warn).toHaveBeenCalled();

    store.selectGroup('group-2');

    expect(store.resultingIntent()).toBe('GRANT');
    warn.mockRestore();
  });

  it('should clear the resulting intent without a request when no group is selected', () => {
    getResultingIntents.mockReturnValue(of(response('group-1', 'GRANT')));
    store.selectGroup('group-1');

    store.selectGroup(null);

    expect(getResultingIntents).toHaveBeenCalledTimes(1);
    expect(store.resultingIntent()).toBeNull();
  });
});
