import { TestBed } from '@angular/core/testing';
import { cold, getTestScheduler } from 'jasmine-marbles';
import { of, throwError } from 'rxjs';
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
    getResultingIntents
      .mockReturnValueOnce(of(response('group-1', 'GRANT')))
      .mockReturnValueOnce(cold('--a|', { a: response('group-1', 'ADJOURN') }));

    store.selectGroup('group-1');
    store.selectGroup('group-1');

    expect(getResultingIntents).toHaveBeenCalledTimes(2);
    expect(store.resultingIntent()).toBe('GRANT');

    getTestScheduler().flush();

    expect(store.resultingIntent()).toBe('ADJOURN');
  });

  it('should keep the current resulting intent when a refresh fails', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    getResultingIntents
      .mockReturnValueOnce(of(response('group-1', 'GRANT')))
      .mockReturnValueOnce(throwError(() => new Error('500')));

    store.selectGroup('group-1');
    store.selectGroup('group-1');

    expect(getResultingIntents).toHaveBeenCalledTimes(2);
    expect(store.resultingIntent()).toBe('GRANT');
    warn.mockRestore();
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
    getResultingIntents
      .mockReturnValueOnce(cold('----a|', { a: response('group-1', 'WITHDRAW') }))
      .mockReturnValueOnce(cold('--b|', { b: response('group-2', 'ADJOURN') }));

    store.selectGroup('group-1');
    store.selectGroup('group-2');
    getTestScheduler().flush();

    expect(store.resultingIntent()).toBe('ADJOURN');
  });

  it('should reset the resulting intent while a different group is loading', () => {
    getResultingIntents
      .mockReturnValueOnce(of(response('group-1', 'GRANT')))
      .mockReturnValueOnce(cold('--b|', { b: response('group-2', 'ADJOURN') }));

    store.selectGroup('group-1');
    store.selectGroup('group-2');

    expect(store.resultingIntent()).toBeNull();

    getTestScheduler().flush();

    expect(store.resultingIntent()).toBe('ADJOURN');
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
