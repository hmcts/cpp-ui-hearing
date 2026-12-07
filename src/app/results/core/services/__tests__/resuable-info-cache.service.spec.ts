import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { provideRouter } from '@angular/router';
import { ReferenceDataService } from '@cpp/reference-data';
import { cold } from 'jasmine-marbles';
import { of } from 'rxjs';
import { reducers } from '../../../../core';
import { ExtendedResolvedDraftResultLine, PromptChoice } from '../../../results.interfaces';
import {
  createDraftResult,
  enableFeature,
  getParsedResultDefinitionByShortCode
} from '../../testing';
import { ReusableInfoLocalCacheService } from '../reusable-info-local-cache.service';
import { ReusableInfoRemoteCacheService } from '../reusable-info-remote-cache.service';
import { BLANK_PROMPT_VALUE, PROMPT_HANDLERS, ReusableInfoService } from '../reusable-info.service';
import { provideCppCoreHttpServices } from '@cpp/core';

describe('ReusableInfoService', () => {
  let localCache: ReusableInfoLocalCacheService;
  let remoteCache: ReusableInfoRemoteCacheService;
  let reusableInfoService: ReusableInfoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideCppCoreHttpServices(),
        provideStore(reducers, {
          runtimeChecks: {}
        }),
        provideRouter([]),
        ReferenceDataService,
        ReusableInfoService,
        ReusableInfoLocalCacheService,
        ReusableInfoRemoteCacheService,
        {
          provide: PROMPT_HANDLERS,
          multi: true,
          useValue: {
            isEqual: () => false
          }
        }
      ],
      teardown: { destroyAfterEach: false }
    });
    localCache = TestBed.inject(ReusableInfoLocalCacheService);
    remoteCache = TestBed.inject(ReusableInfoRemoteCacheService);
    reusableInfoService = TestBed.inject(ReusableInfoService);

    // While reuse of information remains opt-in, we must force enable it for testing
    enableFeature('reuseOfInformation');
  });

  const draftResult = createDraftResult();

  describe('cacheValuesFromDraftResult', () => {
    it('should cache applicable result prompts in local storage', () => {
      const cacheValues$ = cold('--(r|)');
      const expected$ = cold('   --(r|)');

      localCache.cacheValuesFromDraftResult = jest.fn(() => cacheValues$);

      expect(reusableInfoService.cacheValuesFromDraftResult(draftResult)).toBeObservable(expected$);
      expect(localCache.cacheValuesFromDraftResult).toHaveBeenCalledWith(draftResult);
    });
  });

  describe('cacheValuesFromSharedResult', () => {
    it('should cache applicable result prompts in remote storage', async () => {
      const cacheValues$ = cold('--(r|)');
      const expected$ = cold('   --(r|)');

      remoteCache.cacheReusableInfoFromDraftResult = jest.fn(() => cacheValues$);

      expect(reusableInfoService.cacheValuesFromSharedResult(draftResult)).toBeObservable(
        expected$
      );
      expect(remoteCache.cacheReusableInfoFromDraftResult).toHaveBeenCalledWith(draftResult);
    });
  });

  describe('getValuesForResultLine', () => {
    const { promptChoices } = getParsedResultDefinitionByShortCode('NCOSTS');

    it('should fetch from a prompt handler', () => {
      const hierarchy$ = cold('  --(r|)  ', { r: {} });
      const cachedValue$ = cold('  --(r|)', { r: 'CACHED_VALUE' });
      const expected$ = cold('   ----(r|)', {
        r: [
          {
            type: promptChoices[0].type,
            promptRef: promptChoices[0].promptRef,
            value: 'CACHED_VALUE'
          }
        ]
      });

      remoteCache.getValuesForHierarchy = jest.fn(() => hierarchy$);
      TestBed.inject(PROMPT_HANDLERS).push({
        getValue: () => cachedValue$,
        isEqual: (promptChoice: PromptChoice) =>
          promptChoice.promptRef === promptChoices[0].promptRef
      });

      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices
      });

      expect(resultPrompts$).toBeObservable(expected$);
    });

    describe('with a prompt handler that pre-fills its prompt', () => {
      const [promptChoice] = promptChoices;
      const otherCachedValue = { type: 'TXT', promptRef: 'other', value: 'OTHER' };
      const options = {
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices
      };
      const cached = (choice: PromptChoice, value: unknown) => ({
        type: choice.type,
        promptRef: choice.promptRef,
        value
      });
      let getValue: jest.Mock;

      beforeEach(() => {
        getValue = jest.fn(() => of('PREFILLED'));
        TestBed.inject(PROMPT_HANDLERS).push({
          prefill: true,
          getValue,
          isEqual: ({ promptRef }: PromptChoice) => promptRef === promptChoice.promptRef
        });
      });

      it('should give the prompt handler the prompt choice, and mark its value as pre-filled', () => {
        remoteCache.getValuesForHierarchy = jest.fn(() => of({}));

        expect(reusableInfoService.getValuesForResultLine(options)).toBeObservable(
          cold('(a|)', {
            a: expect.arrayContaining([{ ...cached(promptChoice, 'PREFILLED'), prefilled: true }])
          })
        );
        expect(getValue).toHaveBeenCalledWith(expect.objectContaining(options), promptChoice);
      });

      it('should take precedence over a result cached in its entirety', () => {
        remoteCache.getValuesForHierarchy = jest.fn(() =>
          of({
            NCOSTS: [cached(promptChoice, 'CACHED'), otherCachedValue]
          })
        );

        expect(reusableInfoService.getValuesForResultLine(options)).toBeObservable(
          cold('(a|)', {
            a: [otherCachedValue, { ...cached(promptChoice, 'PREFILLED'), prefilled: true }]
          })
        );
      });

      it('should keep the cached value when the prompt handler leaves the prompt blank', () => {
        getValue.mockReturnValue(of(BLANK_PROMPT_VALUE));
        remoteCache.getValuesForHierarchy = jest.fn(() =>
          of({ NCOSTS: [cached(promptChoice, 'CACHED')] })
        );

        expect(reusableInfoService.getValuesForResultLine(options)).toBeObservable(
          cold('(a|)', { a: [cached(promptChoice, 'CACHED')] })
        );
      });

      it('should keep the cached value when it does not yield one', () => {
        getValue.mockReturnValue(of(undefined));
        remoteCache.getValuesForHierarchy = jest.fn(() =>
          of({ NCOSTS: [cached(promptChoice, 'CACHED')] })
        );

        expect(reusableInfoService.getValuesForResultLine(options)).toBeObservable(
          cold('(a|)', { a: [cached(promptChoice, 'CACHED')] })
        );
      });
    });

    it('should use the cache when a prompt handler yields null', () => {
      const localValue = {
        type: promptChoices[0].type,
        promptRef: promptChoices[0].promptRef,
        value: 'LOCAL',
        updatedAt: Date.now()
      };
      TestBed.inject(PROMPT_HANDLERS).push({
        getValue: () => of(null),
        isEqual: (promptChoice: PromptChoice) =>
          promptChoice.promptRef === promptChoices[0].promptRef
      });
      remoteCache.getValuesForHierarchy = jest.fn(() => of({}));
      localCache.getCachedValue = jest.fn(() => localValue);

      expect(
        reusableInfoService.getValuesForResultLine({
          caseId: 'caseId',
          hearingId: 'hearingId',
          orderedDate: '2020-01-01',
          offenceId: 'offenceId',
          defendantId: 'defendantId',
          masterDefendantId: 'masterDefendantId',
          shortCode: 'NCOSTS',
          promptChoices
        })
      ).toBeObservable(cold('(a|)', { a: [localValue] }));
    });

    it('should not let a prompt handler without pre-fill replace a cached result', () => {
      TestBed.inject(PROMPT_HANDLERS).push({
        getValue: () => of('HANDLER_VALUE'),
        isEqual: (promptChoice: PromptChoice) =>
          promptChoice.promptRef === promptChoices[0].promptRef
      });
      const cachedValues = [
        { type: promptChoices[0].type, promptRef: promptChoices[0].promptRef, value: 'CACHED' }
      ];
      remoteCache.getValuesForHierarchy = jest.fn(() => of({ NCOSTS: cachedValues }));

      expect(
        reusableInfoService.getValuesForResultLine({
          caseId: 'caseId',
          hearingId: 'hearingId',
          orderedDate: '2020-01-01',
          offenceId: 'offenceId',
          defendantId: 'defendantId',
          masterDefendantId: 'masterDefendantId',
          shortCode: 'NCOSTS',
          promptChoices
        })
      ).toBeObservable(cold('(a|)', { a: cachedValues }));
    });

    it('should fetch from the local cache', () => {
      const localValue = {
        type: promptChoices[0].type,
        promptRef: promptChoices[0].promptRef,
        value: 'CACHED_VALUE',
        updatedAt: 0
      };
      const hierarchy$ = cold('--(r|)', { r: {} });
      const expected$ = cold(' --(r|)', { r: [localValue] });

      remoteCache.getValuesForHierarchy = jest.fn(() => hierarchy$);
      localCache.getCachedValue = jest.fn(() => localValue);

      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices
      });

      expect(resultPrompts$).toBeObservable(expected$);
      expect(localCache.getCachedValue).toHaveBeenCalledWith(promptChoices[0]);
    });

    it('should fetch from the remote cache', () => {
      const remoteValue = {
        type: promptChoices[0].type,
        promptRef: promptChoices[0].promptRef,
        value: 'CACHED_VALUE'
      };
      const hierarchy$ = cold('  --(r|)  ', { r: {} });
      const cachedValue$ = cold('  --(r|)', { r: remoteValue });
      const expected$ = cold('   ----(r|)', { r: [remoteValue] });

      remoteCache.getValuesForHierarchy = jest.fn(() => hierarchy$);
      remoteCache.fetchCachedPromptValue = jest.fn(() => cachedValue$);

      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices
      });

      expect(resultPrompts$).toBeObservable(expected$);
      expect(remoteCache.fetchCachedPromptValue).toHaveBeenCalledWith({
        hearingId: 'hearingId',
        masterDefendantId: 'masterDefendantId',
        offenceId: 'offenceId',
        orderedDate: '2020-01-01',
        promptRef: promptChoices[0].promptRef,
        type: promptChoices[0].type
      });
    });

    it('should not fetch from the remote cache for application targets', () => {
      const expected$ = cold('(r|)', { r: [] });

      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        applicationId: 'offenceId',
        shortCode: 'NCOSTS',
        promptChoices
      });

      expect(resultPrompts$).toBeObservable(expected$);
    });

    it('should filter empty values', () => {
      const hierarchy$ = cold('--(r|)  ', { r: {} });
      const cachedValue$ = cold('--(r|)', { r: undefined });
      const expected$ = cold(' ----(r|)', { r: [] });

      localCache.getCachedValue = jest.fn();
      remoteCache.getValuesForHierarchy = jest.fn(() => hierarchy$);
      remoteCache.fetchCachedPromptValue = jest.fn(() => cachedValue$);

      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices
      });

      expect(resultPrompts$).toBeObservable(expected$);
    });

    it('should handle an empty prompt choices array', () => {
      const expected$ = cold(' (r|)', { r: [] });
      const resultPrompts$ = reusableInfoService.getValuesForResultLine({
        caseId: 'caseId',
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        offenceId: 'offenceId',
        defendantId: 'defendantId',
        masterDefendantId: 'masterDefendantId',
        shortCode: 'NCOSTS',
        promptChoices: []
      });

      expect(resultPrompts$).toBeObservable(expected$);
    });
  });

  describe('fetchPromptValuesForHierarchy', () => {
    it('should fetch the values of child definitions', () => {
      const fetchValues$ = cold('--(r|)', { r: {} });
      const expected$ = cold('   --(r|)', { r: {} });

      remoteCache.getValuesForHierarchy = jest.fn(() => fetchValues$);

      const resultLine = { offenceId: 'offenceId' } as ExtendedResolvedDraftResultLine;
      const result$ = reusableInfoService.getValuesForHierarchy({
        ...resultLine,
        hearingId: 'hearingId'
      });

      expect(result$).toBeObservable(expected$);
      expect(remoteCache.getValuesForHierarchy).toHaveBeenCalledWith({
        hearingId: 'hearingId',
        ...resultLine
      });
    });

    it('should do nothing for application result lines', () => {
      const expected$ = cold('(r|)', { r: {} });
      const resultLine = { applicationId: 'applicationId' } as ExtendedResolvedDraftResultLine;
      const result$ = reusableInfoService.getValuesForHierarchy({
        ...resultLine,
        hearingId: 'hearingId'
      });

      remoteCache.getValuesForHierarchy = jest.fn();

      expect(result$).toBeObservable(expected$);
      expect(remoteCache.getValuesForHierarchy).not.toHaveBeenCalled();
    });
  });
});
