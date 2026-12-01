import { Inject, Injectable, InjectionToken } from '@angular/core';
import { featuresExist, getUserServices } from '@cpp/users-groups';
import { select, Store } from '@ngrx/store';
import { isEqual } from 'lodash-es';
import { forkJoin, from, Observable, of } from 'rxjs';
import { concatMap, defaultIfEmpty, filter, map, switchMap, take } from 'rxjs/operators';
import {
  CachedPromptValue,
  CachedPromptValuesKeyedByShortcode,
  DraftResult,
  PromptChoice,
  TargetLike
} from '../../results.interfaces';
import { omitUndefined } from '../../../core';
import { ResultsState } from '../store';
import { ReusableInfoLocalCacheService } from './reusable-info-local-cache.service';
import { ReusableInfoRemoteCacheService } from './reusable-info-remote-cache.service';

export interface CreateResultPromptsForApplicationOptions {
  hearingId: string;
  applicationId: string;
  orderedDate: string;
  promptChoices: PromptChoice[];
}

export interface CreateResultPromptsForOffenceOptions {
  hearingId: string;
  masterDefendantId: string;
  offenceId?: string;
  applicationId?: string;
  caseId?: string;
  defendantId?: string;
  orderedDate: string;
  promptChoices: PromptChoice[];
}

export type CreateResultPromptsOptions =
  | CreateResultPromptsForApplicationOptions
  | CreateResultPromptsForOffenceOptions;

export interface PromptHandler {
  readonly prefill?: boolean;
  isEqual(promptChoice: PromptChoice): boolean;
  getValue(
    options: Omit<CreateResultPromptsOptions, 'promptChoices'>,
    promptChoice?: PromptChoice
  ): Observable<unknown>;
}

export const PROMPT_HANDLERS = new InjectionToken<PromptHandler[]>('PromptHandlers');

// leaves the prompt blank rather than falling back to a cached value
export const BLANK_PROMPT_VALUE = Object.freeze({});

export const isBlankPromptValue = (value: unknown): boolean => isEqual(value, BLANK_PROMPT_VALUE);

// This service acts as facade for prompt handlers, the local and remote caching
// mechanisms, and also the permissions required to use them. In the event that
// the feature is disabled then the caching methods on this service will return
// empty values compatible with their consumers. Once the feature is permanent,
// it can be omitted from this location.
@Injectable({ providedIn: 'root' })
export class ReusableInfoService {
  constructor(
    @Inject(PROMPT_HANDLERS) private promptHandlers: PromptHandler[],
    private localCache: ReusableInfoLocalCacheService,
    private remoteCache: ReusableInfoRemoteCacheService,
    private store: Store<ResultsState>
  ) {}

  /**
   * Cache any values from the draft result. This will cache only those values
   * for peristence in the local cache layer, and should be used only when the
   * draft result is being saved (and not shared).
   *
   * @param draftResult the draft result to locally cache values from
   * @returns an observable that emits once the values have been cached
   */
  cacheValuesFromDraftResult(draftResult: DraftResult): Observable<unknown> {
    if (this.enabled) {
      return this.localCache.cacheValuesFromDraftResult(draftResult);
    }
    return of();
  }

  /**
   * Cache any values from a shared result. This will cache values for
   * peristence in the remote cache layer, and should be used when the draft
   * result is being shared.
   *
   * @param draftResult the draft result to remotely cache values from
   * @returns an observable that emits once the values have been cached
   */
  cacheValuesFromSharedResult(draftResult: DraftResult): Observable<unknown> {
    if (this.enabled) {
      return this.remoteCache.cacheReusableInfoFromDraftResult(draftResult);
    }
    return of([]);
  }

  /**
   * Obtain a reusable value for a prompt choice based on the cache /
   * prompt handlers. The internal logic for determining a value for a given
   * prompt choice is, in order or priority:
   *
   * 1. a value can be obtained for this prompt choice when iterating through
   *    any registered prompt handlers
   * 2. a locally cached value exists
   * 3. the target is an offence and a remotely cached value exists.
   *
   * Note that the order of 2 and 3 is arbitrary as the prompt choices that
   * would have cached values remotely cannot also have them locally, and vice
   * versa.
   *
   * @param promptChoice the prompt choice for which to find a reusable value
   * @param options the target metadata
   * @param prefill whether prompt handlers that pre-fill their prompt are considered
   * @returns an observable that emits a cached prompt value where present
   */
  getValueForPromptChoice(
    promptChoice: PromptChoice,
    options: TargetLike<{ hearingId: string; orderedDate: string }>,
    prefill = true
  ): Observable<CachedPromptValue> {
    const { promptRef, type } = promptChoice;
    const promptHandlers = prefill
      ? this.promptHandlers
      : this.promptHandlers.filter(promptHandler => !promptHandler.prefill);

    return this.getValueForPromptHandlers(promptChoice, options, promptHandlers).pipe(
      switchMap(valueFromPromptHandler => {
        if (valueFromPromptHandler === null) {
          const localCacheItem = this.localCache.getCachedValue(promptChoice);

          if ('offenceId' in options && localCacheItem === undefined) {
            return this.remoteCache.fetchCachedPromptValue({
              hearingId: options.hearingId,
              offenceId: options.offenceId,
              orderedDate: options.orderedDate,
              masterDefendantId: options.masterDefendantId,
              promptRef,
              type
            });
          }
          return of(localCacheItem);
        }
        return of({ type, promptRef, ...valueFromPromptHandler });
      })
    );
  }

  /**
   * Fetch a hierarchy of cached values for a result line. Where a result
   * definition has been cached in its entirety – i.e. its prompt values, its
   * child relations, and the prompt values of its children – then multiple
   * cached values for multiple result definitions will be available. This
   * dictionary of cached values (keyed by the shortcode of each cached result
   * definition) can then be provided when (re)building the previous hierarchy
   * of result lines.
   *
   * A hierarchy can be fetched from any depth, which is to say, if a shortcode
   * 'BAIC' were to exist as a standalone result line or as the child of another
   * result line, then in both cases, a hierarchy of values can be fetched for
   * BAIC and its subsequent children.
   *
   * @param options the target keys and shortcode for which the hierarchy be
   * fetched
   * @returns an observable that emits a dictionary of cached prompt values
   * keyed by the shortcode of the result definition
   */
  getValuesForHierarchy(
    options: TargetLike<{ hearingId: string; shortCode: string }>
  ): Observable<CachedPromptValuesKeyedByShortcode> {
    // Note that applications are not yet supported by remote caching
    if ('offenceId' in options && this.enabled) {
      return this.remoteCache.getValuesForHierarchy(options);
    }
    return of({});
  }

  /**
   * A pre-filled value takes precedence over the cached one, unless it is empty.
   *
   * @param cachedValues the values of the cached result
   * @param options the prompt choices and related target data
   * @returns an observable that emits the values for the result line
   */
  prefillCachedValues(
    cachedValues: CachedPromptValue[],
    options: TargetLike<{ hearingId: string; orderedDate: string; promptChoices: PromptChoice[] }>
  ): Observable<CachedPromptValue[]> {
    const prefillHandlers = this.promptHandlers.filter(({ prefill }) => prefill);

    return forkJoin([
      of(cachedValues),
      ...options.promptChoices.map(promptChoice =>
        this.getValueForPromptHandlers(promptChoice, options, prefillHandlers).pipe(
          map((prefilled): CachedPromptValue | undefined =>
            prefilled && !isBlankPromptValue(prefilled.value)
              ? omitUndefined({
                  type: promptChoice.type,
                  promptRef: promptChoice.promptRef,
                  ...prefilled
                })
              : undefined
          )
        )
      )
    ]).pipe(
      map(([values, ...prefilledValues]) =>
        prefilledValues
          .filter((prefilled): prefilled is CachedPromptValue => !!prefilled)
          .reduce(
            (merged, prefilled) => [
              ...merged.filter(({ promptRef }) => promptRef !== prefilled.promptRef),
              prefilled
            ],
            values
          )
      )
    );
  }

  private get enabled(): boolean {
    let valid: boolean;

    this.store
      .pipe(
        select(getUserServices),
        map(services => featuresExist(services, ['reuseOfInformation'])),
        take(1)
      )
      .subscribe(hasFeature => {
        valid = hasFeature;
      });

    return valid;
  }

  /**
   * Obtain any values for a collection of prompt choices based on the cache /
   * prompt handlers. The internal logic for determining a value for a given
   * prompt choice is, in order or priority:
   *
   * 1. a collection of values exists in its entirey due to a remotely cached
   *    hierarchy
   * 2. a value can be obtained for this prompt choice via #getValueForPromptChoice
   *
   * @param options the prompt choices and related target data
   * @param prefill whether prompt handlers that pre-fill their prompt are considered
   * @returns an observable that emits an array of result prompts
   */
  getValuesForResultLine(
    options: TargetLike<{
      hearingId: string;
      shortCode: string;
      orderedDate: string;
      promptChoices: PromptChoice[];
    }>,
    prefill = true
  ): Observable<CachedPromptValue[]> {
    if (this.enabled && options.promptChoices.length > 0) {
      return this.getValuesForHierarchy(options)
        .pipe(
          switchMap(values =>
            values[options.shortCode]
              ? prefill
                ? this.prefillCachedValues(values[options.shortCode], options)
                : of(values[options.shortCode])
              : forkJoin(
                  options.promptChoices.map(promptChoice =>
                    this.getValueForPromptChoice(promptChoice, options, prefill)
                  )
                )
          )
        )
        .pipe(map(values => values.filter(Boolean)));
    }
    return of([]);
  }

  /**
   * Iterate through any registered prompt handlers to evaluate whether a value
   * can be obtained based on the equality criteria of the prompt handler. Once
   * a prompt handler is found, and it yields a value, all subsequent handlers
   * are aborted. Note that, if a matching prompt handler is found and it does
   * not yield, the next prompt handler is considered.
   *
   * @param promptChoice the prompt choice to obtain a value for
   * @param options the options for a target
   * @param promptHandlers the prompt handlers to consider
   * @returns an observable that emits either a yielded value, marked when it is
   * pre-filled (or null, where none exists)
   */
  private getValueForPromptHandlers<T extends Omit<CreateResultPromptsOptions, 'promptChoices'>>(
    promptChoice: PromptChoice,
    options: T,
    promptHandlers = this.promptHandlers
  ): Observable<Pick<CachedPromptValue, 'value' | 'prefilled'> | null> {
    return from(promptHandlers).pipe(
      filter(promptHandler => promptHandler.isEqual(promptChoice)),
      concatMap(promptHandler =>
        promptHandler.getValue(options, promptChoice).pipe(
          map(value => ({
            value,
            prefilled: promptHandler.prefill
          }))
        )
      ),
      filter(({ value }) => value !== undefined),
      take(1),
      map(({ value, prefilled }) => (value === null ? null : omitUndefined({ value, prefilled }))),
      defaultIfEmpty(null)
    );
  }
}
