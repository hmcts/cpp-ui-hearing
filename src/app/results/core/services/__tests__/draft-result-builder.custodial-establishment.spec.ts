import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReferenceDataService } from '@cpp/reference-data';
import { provideCppCoreHttpServices } from '@cpp/core';
import { provideStore, Store } from '@ngrx/store';
import produce from 'immer';
import { defer, of, throwError } from 'rxjs';
import {
  AppState,
  HearingDetail,
  HearingDetailResponse,
  HearingService,
  LoadHearingDetailSuccessAction,
  reducers
} from '../../../../core';
import { FullNamePipe } from '../../../../shared';
import {
  CachedPromptValuesKeyedByShortcode,
  CopyDraftResultsTarget,
  DraftResultPrompt,
  ExtendedResolvedDraftResultLine
} from '../../../results.interfaces';
import {
  createDraftResultPromptsForShortcode,
  DraftResultBuilder,
  enableFeature,
  getParsedResultDefinitionByShortCode
} from '../../testing';
import { DraftResultBuilderService } from '../draft-result-builder.service';
import { NotepadParserService } from '../notepad-parser.service';
import { PrisonPromptHandler } from '../prompt-handlers/prison';
import { ReusableInfoLocalCacheService } from '../reusable-info-local-cache.service';
import { ReusableInfoRemoteCacheService } from '../reusable-info-remote-cache.service';
import { PROMPT_HANDLERS, ReusableInfoService } from '../reusable-info.service';

describe('DraftResultBuilderService – prison from custodial establishment', () => {
  let draftResultBuilder: DraftResultBuilder;
  let getHearing: jest.SpyInstance;
  let remoteHierarchy: CachedPromptValuesKeyedByShortcode;

  const orderedDate = '2021-01-01';
  const highDown = { prisonOrganisationName: 'HMP/YOI High Down' };

  const defendant = (id: string, caseId: string, masterDefendantId: string, prison?: string) => ({
    id,
    prosecutionCaseId: caseId,
    masterDefendantId,
    personDefendant: prison
      ? { custodialEstablishment: { id: prison, name: prison, custody: 'Prison' } }
      : {}
  });

  // D1 – HMP Bure; D2 – none on case1 but HMP/YOI Eastwood Park on case2 (matched); D3 – none anywhere
  const hearing = {
    id: 'hearingId',
    prosecutionCases: [
      {
        id: 'case1',
        defendants: [
          defendant('D1', 'case1', 'MD1', 'HMP Bure'),
          defendant('D2', 'case1', 'MD2'),
          defendant('D3', 'case1', 'MD3')
        ]
      },
      { id: 'case2', defendants: [defendant('D2-case2', 'case2', 'MD2', 'HMP/YOI Eastwood Park')] }
    ]
  };

  // the hearing after D3's custodial establishment was set in Edit Case
  const hearingWithD3InEastwoodPark = {
    ...hearing,
    prosecutionCases: [
      {
        ...hearing.prosecutionCases[0],
        defendants: [
          defendant('D1', 'case1', 'MD1', 'HMP Bure'),
          defendant('D2', 'case1', 'MD2'),
          defendant('D3', 'case1', 'MD3', 'HMP/YOI Eastwood Park')
        ]
      },
      hearing.prosecutionCases[1]
    ]
  };

  const datedDefendant = (
    id: string,
    caseId: string,
    masterDefendantId: string,
    prison?: string,
    lastUpdated?: string
  ) => ({
    id,
    prosecutionCaseId: caseId,
    masterDefendantId,
    personDefendant: prison
      ? { custodialEstablishment: { id: prison, name: prison, custody: 'Prison', lastUpdated } }
      : {}
  });
  const hearingWithDates = {
    id: 'hearingId',
    prosecutionCases: [
      {
        id: 'case1',
        defendants: [
          datedDefendant('D5', 'case1', 'MD5', 'HMP Bure', '2026-10-01T09:00:00Z'),
          datedDefendant('D6', 'case1', 'MD6'),
          datedDefendant('D7', 'case1', 'MD7')
        ]
      },
      {
        id: 'case2',
        defendants: [
          datedDefendant(
            'D5-case2',
            'case2',
            'MD5',
            'HMP/YOI Eastwood Park',
            '2026-11-01T09:00:00Z'
          ),
          datedDefendant(
            'D6-case2',
            'case2',
            'MD6',
            'HMP/YOI Eastwood Park',
            '2026-10-10T09:00:00Z'
          )
        ]
      },
      {
        id: 'case3',
        defendants: [datedDefendant('D6-case3', 'case3', 'MD6', 'HMP Bure', '2026-11-10T09:00:00Z')]
      }
    ]
  };

  const target = (
    defendantId: string,
    masterDefendantId: string,
    offenceId = `${defendantId}-O1`,
    caseId = 'case1'
  ) => ({ caseId, defendantId, masterDefendantId, offenceId });

  const addRi = (defendantId: string, masterDefendantId: string, offenceId?: string) =>
    draftResultBuilder.parseTextOptions({
      ...target(defendantId, masterDefendantId, offenceId),
      originalText: 'ri',
      orderedDate
    });

  const addRiOn = (caseId: string, defendantId: string, masterDefendantId: string) =>
    draftResultBuilder.parseTextOptions({
      ...target(defendantId, masterDefendantId, undefined, caseId),
      originalText: 'ri',
      orderedDate
    });

  const resultLineFor = (offenceId: string): ExtendedResolvedDraftResultLine =>
    Object.values(draftResultBuilder.draftResult.resultLines).find(
      line => 'offenceId' in line && line.offenceId === offenceId && 'resultPrompts' in line
    ) as ExtendedResolvedDraftResultLine;

  const prisonPromptOf = (line: ExtendedResolvedDraftResultLine) =>
    line?.resultPrompts.find(prompt => prompt.promptRef === 'prison');

  const prisonOf = (offenceId: string): Record<string, unknown> | undefined => {
    const prison = prisonPromptOf(resultLineFor(offenceId));

    return prison
      ? (prison.value as DraftResultPrompt[]).reduce(
          (parts, child) => ({ ...parts, [child.promptRef]: child.value }),
          {} as Record<string, unknown>
        )
      : undefined;
  };

  const withSessionPrison = (value: Record<string, string>) =>
    localStorage.setItem(
      'prompts-cache',
      JSON.stringify([{ promptRef: 'prison', type: 'NAMEADDRESS', value, updatedAt: Date.now() }])
    );

  const latestHearingIs = (latest: unknown) =>
    getHearing.mockReturnValue(of({ hearing: latest } as unknown as HearingDetailResponse));

  const copyResults = (targets: CopyDraftResultsTarget[], latestHearing?: unknown) =>
    draftResultBuilder.copyResultLines(targets, latestHearing as HearingDetail);

  beforeEach(() => {
    localStorage.removeItem('prompts-cache');
    remoteHierarchy = {};
    TestBed.configureTestingModule({
      providers: [
        provideCppCoreHttpServices(),
        provideStore(reducers, {
          initialState: { hearings: { current: { hearing } } } as unknown as AppState,
          runtimeChecks: {}
        }),
        provideRouter([]),
        DraftResultBuilderService,
        ReusableInfoService,
        ReusableInfoLocalCacheService,
        {
          provide: ReferenceDataService,
          useValue: {
            fetchResuableInfoDefinitions: () =>
              of({
                reusablePromptDefinitions: [
                  { promptRef: 'prison', type: 'NAMEADDRESS', cacheable: 2 }
                ]
              })
          }
        },
        {
          provide: ReusableInfoRemoteCacheService,
          useValue: {
            fetchCachedPromptValue: () => of(undefined),
            getValuesForHierarchy: () => of(remoteHierarchy)
          }
        },
        {
          provide: PROMPT_HANDLERS,
          useFactory: (prisonHandler: PrisonPromptHandler) => [prisonHandler],
          deps: [PrisonPromptHandler]
        },
        NotepadParserService,
        FullNamePipe
      ],
      teardown: { destroyAfterEach: false }
    });
    enableFeature('reuseOfInformation');
    getHearing = jest.spyOn(TestBed.inject(HearingService), 'getHearing');
    latestHearingIs(hearing);
    draftResultBuilder = new DraftResultBuilder(TestBed.inject(DraftResultBuilderService));
  });

  afterEach(() => localStorage.removeItem('prompts-cache'));

  describe('when a custodial result is added in the notepad', () => {
    it("should pre-populate the prison, with its emails, from the defendant's custodial establishment", async () => {
      await addRi('D1', 'MD1');

      expect(prisonOf('D1-O1')).toEqual({
        prisonOrganisationName: 'HMP Bure',
        prisonEmailAddress1: 'OMU.Bure@justice.gov.uk'
      });
      expect(resultLineFor('D1-O1').prefilledPromptRefs).toEqual(['prison']);
    });

    it('should pre-populate each defendant with their own establishment, incl. a matched case', async () => {
      await addRi('D1', 'MD1');
      await addRi('D2', 'MD2');

      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP Bure');
      expect(prisonOf('D2-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });

    it('should prefer the establishment over the prison of the session, which still applies otherwise', async () => {
      withSessionPrison(highDown);
      await addRi('D1', 'MD1');
      await addRi('D3', 'MD3');

      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP Bure');
      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP/YOI High Down');
      expect(resultLineFor('D3-O1').prefilledPromptRefs).toBeUndefined();
    });

    it('should leave the prison blank without an establishment or session value', async () => {
      await addRi('D3', 'MD3');

      expect(resultLineFor('D3-O1')).toBeDefined();
      expect(prisonOf('D3-O1')).toBeUndefined();
    });

    it('should read the hearing again, in the background, as Edit Case may have changed it', async () => {
      // the store still holds the hearing loaded before the change
      latestHearingIs(hearingWithD3InEastwoodPark);
      await addRi('D3', 'MD3');

      expect(getHearing).toHaveBeenCalledWith('hearingId', true);
      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });

    it('should leave the prison empty, not use the session or the loaded hearing, when the hearing cannot be read', async () => {
      withSessionPrison(highDown);
      TestBed.inject(Store).dispatch(
        new LoadHearingDetailSuccessAction({
          hearing: hearingWithD3InEastwoodPark
        } as unknown as HearingDetailResponse)
      );
      getHearing.mockReturnValue(throwError(() => new Error('offline')));
      await addRi('D3', 'MD3');

      expect(resultLineFor('D3-O1')).toBeDefined();
      expect(prisonOf('D3-O1')).toBeUndefined();
    });

    it('should leave the prison empty when the establishment is not in the prison list', async () => {
      withSessionPrison(highDown);
      latestHearingIs({
        ...hearing,
        prosecutionCases: [{ id: 'case1', defendants: [defendant('D1', 'case1', 'MD1', 'HMP X')] }]
      });
      await addRi('D1', 'MD1');

      expect(prisonOf('D1-O1')).toBeUndefined();
    });

    it('should read the hearing once for the custodial results of one entry', async () => {
      const read = jest.fn();
      getHearing.mockReturnValue(defer(() => (read(), of({ hearing }))));
      await draftResultBuilder.parseTextOptions(
        { ...target('D1', 'MD1'), originalText: 'ri', orderedDate },
        { ...target('D2', 'MD2'), originalText: 'ri', orderedDate }
      );

      expect(read).toHaveBeenCalledTimes(1);
      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP Bure');
      expect(prisonOf('D2-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });

    it('should not read the hearing for a result without a prison', async () => {
      const read = jest.fn();
      getHearing.mockReturnValue(defer(() => (read(), of({ hearing }))));
      await draftResultBuilder.parseTextOptions({
        ...target('D1', 'MD1'),
        originalText: 'rr',
        orderedDate
      });

      expect(read).not.toHaveBeenCalled();
    });

    it('should keep the prison of an existing result when more results are added', async () => {
      await addRi('D1', 'MD1');
      await draftResultBuilder.updateResultPrompts({
        resultLineId: resultLineFor('D1-O1').resultLineId,
        resultPrompts: createDraftResultPromptsForShortcode('ri').map(prompt =>
          prompt.promptRef === 'prison'
            ? {
                ...prompt,
                value: [
                  { promptRef: 'prisonOrganisationName', value: 'HMP/YOI Eastwood Park' },
                  { promptRef: 'prisonEmailAddress1', value: 'example@example.org' }
                ]
              }
            : prompt
        )
      });

      await addRi('D1', 'MD1', 'D1-O2');

      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
      expect(prisonOf('D1-O2')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should not pre-populate when the remaining results are only re-evaluated, e.g. after a delete', async () => {
      // IMP has a mandatory TIMP child with a prison prompt
      await draftResultBuilder.parseTextOptions(
        { ...target('D1', 'MD1'), originalText: 'imp', orderedDate },
        { ...target('D1', 'MD1', 'D1-O2'), originalText: 'rr', orderedDate }
      );
      const prefill = jest.spyOn(TestBed.inject(PrisonPromptHandler), 'getValue');

      await draftResultBuilder.destroyResultLine(resultLineFor('D1-O2').resultLineId);

      expect(prefill).not.toHaveBeenCalled();
    });

    it('should not pre-populate a result entered against the application itself', async () => {
      withSessionPrison(highDown);
      await draftResultBuilder.parseTextOptions({
        applicationId: 'app1',
        masterDefendantId: 'MD1',
        originalText: 'ri',
        orderedDate
      });

      const applicationResult = Object.values(draftResultBuilder.draftResult.resultLines).find(
        (line): line is ExtendedResolvedDraftResultLine =>
          'applicationId' in line && line.applicationId === 'app1' && 'resultPrompts' in line
      );
      expect(getHearing).not.toHaveBeenCalled();
      expect(applicationResult.prefilledPromptRefs).toBeUndefined();
    });

    it('should use the application subject for a cloned offence when no case in the hearing has one', async () => {
      latestHearingIs({
        id: 'hearingId',
        prosecutionCases: [],
        courtApplications: [
          {
            id: 'app1',
            subject: {
              id: 'subject1',
              masterDefendant: {
                masterDefendantId: 'MD4',
                personDefendant: {
                  custodialEstablishment: { id: 'x', name: 'HMP Bure', custody: 'Prison' }
                }
              }
            }
          }
        ]
      });
      await draftResultBuilder.parseTextOptions({
        ...target('D4', 'MD4', 'D4-O1', 'inactive'),
        applicationId: 'app1',
        originalText: 'ri',
        orderedDate
      });

      expect(prisonOf('D4-O1')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should pre-populate a child result added to a result', async () => {
      await draftResultBuilder.parseTextOptions({
        ...target('D1', 'MD1'),
        originalText: 'ccii',
        orderedDate
      });
      const parent = resultLineFor('D1-O1');
      await draftResultBuilder.addChild({
        belongsToResultLineId: parent.resultLineId,
        shortCode: 'ri',
        orderedDate
      });

      const child = Object.values(draftResultBuilder.draftResult.resultLines).find(
        (line): line is ExtendedResolvedDraftResultLine =>
          'shortCode' in line && line.shortCode.toLowerCase() === 'ri'
      );
      expect(prisonPromptOf(child)).toBeDefined();
      expect(child.prefilledPromptRefs).toEqual(['prison']);
    });
  });

  describe('when a whole result is cached remotely', () => {
    beforeEach(() => {
      remoteHierarchy = {
        [getParsedResultDefinitionByShortCode('ri').shortCode]: [
          { promptRef: 'prison', type: 'NAMEADDRESS', value: highDown }
        ]
      };
    });

    it('should still prefer the establishment over the cached prison', async () => {
      await addRi('D1', 'MD1');

      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should keep the cached prison without an establishment', async () => {
      await addRi('D3', 'MD3');

      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP/YOI High Down');
    });
  });

  describe('when matched cases in the hearing hold different establishments', () => {
    beforeEach(() => latestHearingIs(hearingWithDates));

    it('should pre-populate both cases with the most recently updated establishment', async () => {
      await addRiOn('case1', 'D5', 'MD5');
      await addRiOn('case2', 'D5-case2', 'MD5');

      // case 1 holds HMP Bure, but Eastwood Park on case 2 was updated more recently
      expect(prisonOf('D5-O1')).toEqual({
        prisonOrganisationName: 'HMP/YOI Eastwood Park',
        prisonEmailAddress1: 'Custody.Eastwoodpark@justice.gov.uk',
        prisonEmailAddress2: 'Reception.EastwoodPark@justice.gov.uk'
      });
      expect(prisonOf('D5-case2-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });

    it('should use the matched case with the most recently updated establishment when the own case is blank', async () => {
      await addRiOn('case1', 'D6', 'MD6');

      // case 2 – Eastwood Park (10 Oct), case 3 – Bure (10 Nov)
      expect(prisonOf('D6-O1')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should still use the session prison when no matched case has an establishment', async () => {
      withSessionPrison(highDown);
      await addRiOn('case1', 'D7', 'MD7');

      expect(prisonOf('D7-O1')?.prisonOrganisationName).toBe('HMP/YOI High Down');
    });
  });

  describe('when the session cache is updated from the draft', () => {
    const prisonChoice = { promptRef: 'prison', type: 'NAMEADDRESS' };
    const cacheDraft = (draftResult = draftResultBuilder.draftResult) =>
      TestBed.inject(ReusableInfoLocalCacheService)
        .cacheValuesFromDraftResult(draftResult)
        .toPromise();
    const sessionPrison = () =>
      TestBed.inject(ReusableInfoLocalCacheService).getCachedValue(prisonChoice);

    it('should not reuse a prison pre-filled from Edit Case for another defendant', async () => {
      await addRi('D1', 'MD1');
      await cacheDraft();

      expect(sessionPrison()).toBeUndefined();
      await addRi('D3', 'MD3');
      expect(prisonOf('D3-O1')).toBeUndefined();
    });

    it('should not reuse it either when the result is already complete', async () => {
      await addRi('D1', 'MD1');
      const { resultLineId } = resultLineFor('D1-O1');
      await cacheDraft(
        produce(draftResultBuilder.draftResult, ({ resultLines }) => {
          (resultLines[resultLineId] as ExtendedResolvedDraftResultLine).valid = true;
        })
      );

      expect(sessionPrison()).toBeUndefined();
      await addRi('D3', 'MD3');
      expect(prisonOf('D3-O1')).toBeUndefined();
    });

    it('should not reuse it either when the user saves the result without changing the prison', async () => {
      await addRi('D1', 'MD1');
      const line = resultLineFor('D1-O1');
      await draftResultBuilder.updateResultPrompts({
        resultLineId: line.resultLineId,
        resultPrompts: line.resultPrompts.map(prompt =>
          prompt.promptRef === 'prison'
            ? {
                ...prompt,
                value: [...(prompt.value as DraftResultPrompt[])]
                  .reverse()
                  .map(({ promptRef, value }) => ({ promptRef, value }))
              }
            : prompt
        ) as DraftResultPrompt[]
      });
      await cacheDraft();

      expect(resultLineFor('D1-O1').prefilledPromptRefs).toEqual(['prison']);
      expect(sessionPrison()).toBeUndefined();
      await addRi('D3', 'MD3');
      expect(prisonOf('D3-O1')).toBeUndefined();
    });

    it('should reuse the prison for another defendant once it is saved by the user', async () => {
      await addRi('D1', 'MD1');
      await draftResultBuilder.updateResultPrompts({
        resultLineId: resultLineFor('D1-O1').resultLineId,
        resultPrompts: createDraftResultPromptsForShortcode('ri').map(prompt =>
          prompt.promptRef === 'prison'
            ? {
                ...prompt,
                value: [
                  { promptRef: 'prisonOrganisationName', value: 'HMP/YOI Eastwood Park' },
                  { promptRef: 'prisonEmailAddress1', value: 'example@example.org' }
                ]
              }
            : prompt
        )
      });
      await cacheDraft();

      await addRi('D3', 'MD3');
      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });
  });

  describe('when a custodial result is copied to other defendants', () => {
    const copyTo = (from: string, ...targets: [string, string][]) =>
      targets.map(([defendantId, masterDefendantId]) => ({
        originalResultLineId: resultLineFor(from).resultLineId,
        ...target(defendantId, masterDefendantId)
      }));

    it("should use each target defendant's own establishment", async () => {
      await addRi('D1', 'MD1');
      await copyResults(copyTo('D1-O1', ['D2', 'MD2']), hearing);

      expect(prisonOf('D1-O1')?.prisonOrganisationName).toBe('HMP Bure');
      expect(prisonOf('D2-O1')).toEqual({
        prisonOrganisationName: 'HMP/YOI Eastwood Park',
        prisonEmailAddress1: 'Custody.Eastwoodpark@justice.gov.uk',
        prisonEmailAddress2: 'Reception.EastwoodPark@justice.gov.uk'
      });
    });

    it('should keep the copied prison when the target defendant has no establishment', async () => {
      await addRi('D1', 'MD1');
      await copyResults(copyTo('D1-O1', ['D3', 'MD3']), hearing);

      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP Bure');
      // still D1's Edit Case value, so not reused for other results
      expect(resultLineFor('D3-O1').prefilledPromptRefs).toEqual(['prison']);
    });

    it("should keep the prison chosen by the user when copying to the same defendant's other offences", async () => {
      await addRi('D1', 'MD1');
      await draftResultBuilder.updateResultPrompts({
        resultLineId: resultLineFor('D1-O1').resultLineId,
        resultPrompts: createDraftResultPromptsForShortcode('ri').map(prompt =>
          prompt.promptRef === 'prison'
            ? {
                ...prompt,
                value: [
                  { promptRef: 'prisonOrganisationName', value: 'HMP/YOI Eastwood Park' },
                  { promptRef: 'prisonEmailAddress1', value: 'example@example.org' }
                ]
              }
            : prompt
        )
      });
      await copyResults(
        [
          {
            originalResultLineId: resultLineFor('D1-O1').resultLineId,
            ...target('D1', 'MD1', 'D1-O2')
          }
        ],
        hearing
      );

      expect(prisonOf('D1-O2')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
      expect(resultLineFor('D1-O2').prefilledPromptRefs).toBeUndefined();
    });

    it('should use the hearing read when copying started, not the one in the store', async () => {
      await addRi('D1', 'MD1');
      getHearing.mockClear();
      await copyResults(copyTo('D1-O1', ['D3', 'MD3']), hearingWithD3InEastwoodPark);

      expect(getHearing).not.toHaveBeenCalled();
      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
    });

    it('should use the same latest hearing for every target', async () => {
      await addRi('D1', 'MD1');
      await copyResults(copyTo('D1-O1', ['D2', 'MD2'], ['D3', 'MD3']), hearing);

      expect(prisonOf('D2-O1')?.prisonOrganisationName).toBe('HMP/YOI Eastwood Park');
      expect(prisonOf('D3-O1')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should keep the copied prison when the latest hearing could not be read', async () => {
      await addRi('D1', 'MD1');
      await copyResults(copyTo('D1-O1', ['D2', 'MD2']));

      expect(prisonOf('D2-O1')?.prisonOrganisationName).toBe('HMP Bure');
    });

    it('should make a copy valid when filling the prison completes its prompts', async () => {
      await addRi('D3', 'MD3');
      const originalResultLineId = resultLineFor('D3-O1').resultLineId;
      await draftResultBuilder.updateResultPrompts({
        resultLineId: originalResultLineId,
        resultPrompts: createDraftResultPromptsForShortcode('ri').filter(
          prompt => prompt.promptRef !== 'prison'
        )
      });

      await copyResults(copyTo('D3-O1', ['D1', 'MD1']), hearing);

      expect(resultLineFor('D3-O1').valid).toBe(false);
      expect(resultLineFor('D1-O1').valid).toBe(true);
    });

    it('should keep the copied values for an application target', async () => {
      await addRi('D1', 'MD1');
      await copyResults([
        { originalResultLineId: resultLineFor('D1-O1').resultLineId, applicationId: 'app1' }
      ]);

      const copy = Object.values(draftResultBuilder.draftResult.resultLines).find(
        (line): line is ExtendedResolvedDraftResultLine =>
          'applicationId' in line && line.applicationId === 'app1' && 'resultPrompts' in line
      );
      expect(copy.resultPrompts).toEqual(resultLineFor('D1-O1').resultPrompts);
    });

    it('should copy a result without a prison unchanged, without a latest hearing', async () => {
      await draftResultBuilder.parseTextOptions({
        ...target('D1', 'MD1'),
        originalText: 'rr',
        orderedDate
      });
      await copyResults(copyTo('D1-O1', ['D3', 'MD3']));

      expect(resultLineFor('D3-O1').resultPrompts).toEqual(resultLineFor('D1-O1').resultPrompts);
    });
  });
});
