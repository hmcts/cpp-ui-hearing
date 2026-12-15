import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState
} from '@ngrx/signals';
import { SelectOption } from '@cpp/pdk';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { v4 as uuid } from 'uuid';
import { getCPPDate, JurisdictionType } from '../../core';
import { NotepadParserService } from '../../results/core/services/notepad-parser.service';
import { DraftResultPrompt, ParsedResult } from '../../results/results.interfaces';
import {
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementResolvedResult,
  BulkResultEnforcementResultDefinition
} from '../model';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';
import { isResultReadyToContinue } from '../utils/bulk-result-enforcement.helper';

const BULK_RESULT_ENFORCEMENT_HEARING_JURISDICTION: JurisdictionType = 'MAGISTRATES';

interface ChildResultEntry {
  shortCode: string;
  label: string;
  resolvedResult: ParsedResult | null;
  resolveResultError: string | null;
  enteredResultPrompts: DraftResultPrompt[];
  children: ChildResultEntry[];
}

interface SelectedResultEntry {
  id: string;
  shortCode: string | null;
  resolvedResult: ParsedResult | null;
  resolveResultError: string | null;
  requestId: number;
  enteredResultPrompts: DraftResultPrompt[];
  childrenResolved: boolean;
  children: ChildResultEntry[];
}

function resolveMandatoryChildren(
  orderedDate: string,
  parsedResult: ParsedResult,
  notepadParserService: NotepadParserService,
  hearingJurisdiction: JurisdictionType
): Observable<ChildResultEntry[]> {
  const mandatoryChildDefinitions =
    'resultDefinitionId' in parsedResult
      ? (parsedResult.childResultDefinitions ?? []).filter(
          childResultDefinition => childResultDefinition.ruleType === 'mandatory'
        )
      : [];

  if (mandatoryChildDefinitions.length === 0) {
    return of([]);
  }

  return forkJoin(
    mandatoryChildDefinitions.map(childResultDefinition =>
      notepadParserService
        .fetchParsedResultDefinition(
          { orderedDate, shortCode: childResultDefinition.shortCode },
          hearingJurisdiction
        )
        .pipe(
          switchMap(childResult =>
            resolveMandatoryChildren(
              orderedDate,
              childResult,
              notepadParserService,
              hearingJurisdiction
            ).pipe(
              map(
                (children): ChildResultEntry => ({
                  shortCode: childResultDefinition.shortCode,
                  label: childResultDefinition.label,
                  resolvedResult: childResult,
                  resolveResultError: null,
                  enteredResultPrompts: [],
                  children
                })
              )
            )
          ),
          catchError((error: Error) =>
            of<ChildResultEntry>({
              shortCode: childResultDefinition.shortCode,
              label: childResultDefinition.label,
              resolvedResult: null,
              resolveResultError: error.message,
              enteredResultPrompts: [],
              children: []
            })
          )
        )
    )
  );
}

// Prefer whatever the user has already entered over the parser's own
// suggested prompt values, so previously-entered values (e.g. after
// navigating to "Check your selection" and back) are shown again instead of
// reverting to a blank/default form.
function resolvePromptsForDisplay(
  parserPrompts: DraftResultPrompt[],
  enteredPrompts: DraftResultPrompt[]
): DraftResultPrompt[] {
  return enteredPrompts.length > 0 ? enteredPrompts : parserPrompts;
}

function flattenChildren(
  children: ChildResultEntry[],
  parentPath: string[] = []
): BulkResultEnforcementChildResultPrompts[] {
  return children.reduce<BulkResultEnforcementChildResultPrompts[]>((flattened, child) => {
    const path = [...parentPath, child.shortCode];
    const result = child.resolvedResult;
    const isResolved = !!result && 'resultDefinitionId' in result;

    flattened.push({
      shortCode: child.shortCode,
      label: child.label,
      path,
      resolvedResult: child.resolvedResult,
      resolvedResultLabel: isResolved ? result.label : null,
      promptChoices: isResolved ? result.promptChoices : [],
      resultPrompts: isResolved
        ? resolvePromptsForDisplay(result.resolvedResultPrompts, child.enteredResultPrompts)
        : [],
      enteredResultPrompts: child.enteredResultPrompts,
      resolveResultError: child.resolveResultError
    });

    return flattened.concat(flattenChildren(child.children, path));
  }, []);
}

function updateChildTreeAtPath(
  children: ChildResultEntry[],
  path: string[],
  resultPrompts: DraftResultPrompt[]
): ChildResultEntry[] {
  const [shortCode, ...rest] = path;

  return children.map(child => {
    if (child.shortCode !== shortCode) {
      return child;
    }

    return rest.length > 0
      ? { ...child, children: updateChildTreeAtPath(child.children, rest, resultPrompts) }
      : { ...child, enteredResultPrompts: resultPrompts };
  });
}

export interface BulkResultEnforcementResultDefinitionsState {
  resultDefinitions: BulkResultEnforcementResultDefinition[];
  resultDefinitionsHearingDate: string | null;
  selectedResults: SelectedResultEntry[];
}

function createEmptyResultEntry(): SelectedResultEntry {
  return {
    id: uuid(),
    shortCode: null,
    resolvedResult: null,
    resolveResultError: null,
    requestId: 0,
    enteredResultPrompts: [],
    childrenResolved: false,
    children: []
  };
}

export function createInitialBulkResultEnforcementResultDefinitionsState(): BulkResultEnforcementResultDefinitionsState {
  return {
    resultDefinitions: [],
    resultDefinitionsHearingDate: null,
    selectedResults: [createEmptyResultEntry()]
  };
}

export const withBulkResultEnforcementResultDefinitions = () =>
  signalStoreFeature(
    withState(createInitialBulkResultEnforcementResultDefinitionsState),
    withComputed(({ resultDefinitions }) => ({
      resultDefinitionOptions: computed((): SelectOption<string>[] =>
        resultDefinitions().map(({ shortCode, label }) => ({ value: shortCode, label }))
      ),
      resultDefinitionLabelsByShortCode: computed(
        (): Record<string, string> =>
          resultDefinitions().reduce<Record<string, string>>(
            (labelsByShortCode, { shortCode, label }) => {
              labelsByShortCode[shortCode] = label;
              return labelsByShortCode;
            },
            {}
          )
      ),
      // Looked up when building a batch submission's TemplateResultLines - a
      // child result (e.g. a mandatory next-hearing line) isn't necessarily
      // part of this list, so this won't have an entry for every shortCode a
      // result/child can resolve to.
      resultDefinitionCategoriesByShortCode: computed(
        (): Record<string, BulkResultEnforcementResultDefinition['category']> =>
          resultDefinitions().reduce<
            Record<string, BulkResultEnforcementResultDefinition['category']>
          >((categoriesByShortCode, { shortCode, category }) => {
            categoriesByShortCode[shortCode] = category;
            return categoriesByShortCode;
          }, {})
      )
    })),
    withComputed(({ selectedResults }) => {
      const resolvedResultEntries = computed((): BulkResultEnforcementResolvedResult[] =>
        selectedResults().map(entry => {
          const result = entry.resolvedResult;
          const isResolved = !!result && 'resultDefinitionId' in result;

          return {
            id: entry.id,
            shortCode: entry.shortCode,
            resolvedResult: entry.resolvedResult,
            resolvedResultLabel: isResolved ? result.label : null,
            promptChoices: isResolved ? result.promptChoices : [],
            resultPrompts: isResolved
              ? resolvePromptsForDisplay(result.resolvedResultPrompts, entry.enteredResultPrompts)
              : [],
            enteredResultPrompts: entry.enteredResultPrompts,
            resolveResultError: entry.resolveResultError,
            childrenResolved: entry.childrenResolved,
            children: flattenChildren(entry.children)
          };
        })
      );

      return {
        resolvedResultEntries,
        canContinue: computed((): boolean => {
          const entries = resolvedResultEntries();
          return (
            entries.some(entry => entry.shortCode !== null) &&
            entries.every(isResultReadyToContinue)
          );
        })
      };
    }),
    withMethods(
      (
        store,
        bulkResultEnforcementService = inject(BulkResultEnforcementService),
        notepadParserService = inject(NotepadParserService)
      ) => {
        const cppDate = getCPPDate();
        let requestSequence = 0;

        return {
          hasResultDefinitions: (hearingDate: string) =>
            store.resultDefinitions().length > 0 &&
            store.resultDefinitionsHearingDate() === hearingDate,
          loadResultDefinitions: (
            hearingDate: string
          ): Observable<BulkResultEnforcementResultDefinition[]> =>
            bulkResultEnforcementService
              .getBulkResultEnforcemenrtResultDefinitions(hearingDate)
              .pipe(
                map(({ resultDefinitions }) => resultDefinitions),
                tap(resultDefinitions =>
                  patchState(store, () => ({
                    resultDefinitions,
                    resultDefinitionsHearingDate: hearingDate
                  }))
                )
              ),
          addResult: (): void =>
            patchState(store, state => ({
              selectedResults: [...state.selectedResults, createEmptyResultEntry()]
            })),
          resetSelectedResults: (): void =>
            patchState(store, () => ({ selectedResults: [createEmptyResultEntry()] })),
          removeResult: (id: string): void =>
            patchState(store, state => {
              const remaining = state.selectedResults.filter(entry => entry.id !== id);
              return {
                selectedResults: remaining.length > 0 ? remaining : [createEmptyResultEntry()]
              };
            }),
          selectResult: (id: string, shortCode: string, hearingDate: string): void => {
            const requestId = ++requestSequence;

            patchState(store, state => ({
              selectedResults: state.selectedResults.map(entry =>
                entry.id === id
                  ? {
                      ...entry,
                      shortCode,
                      resolvedResult: null,
                      resolveResultError: null,
                      requestId,
                      enteredResultPrompts: [],
                      childrenResolved: false,
                      children: []
                    }
                  : entry
              )
            }));

            const orderedDate = cppDate.format(hearingDate, cppDate.US_DATE_FORMAT);

            notepadParserService
              .fetchParsedResultDefinition(
                { orderedDate, shortCode },
                BULK_RESULT_ENFORCEMENT_HEARING_JURISDICTION
              )
              .subscribe({
                next: (resolvedResult: ParsedResult) => {
                  patchState(store, state => ({
                    selectedResults: state.selectedResults.map(entry =>
                      entry.id === id && entry.requestId === requestId
                        ? { ...entry, resolvedResult }
                        : entry
                    )
                  }));

                  resolveMandatoryChildren(
                    orderedDate,
                    resolvedResult,
                    notepadParserService,
                    BULK_RESULT_ENFORCEMENT_HEARING_JURISDICTION
                  ).subscribe(children =>
                    patchState(store, state => ({
                      selectedResults: state.selectedResults.map(entry =>
                        entry.id === id && entry.requestId === requestId
                          ? { ...entry, children, childrenResolved: true }
                          : entry
                      )
                    }))
                  );
                },
                error: (error: Error) =>
                  patchState(store, state => ({
                    selectedResults: state.selectedResults.map(entry =>
                      entry.id === id && entry.requestId === requestId
                        ? { ...entry, resolveResultError: error.message }
                        : entry
                    )
                  }))
              });
          },
          setResultPrompts: (
            id: string,
            resultPrompts: DraftResultPrompt[],
            path: string[] = []
          ): void =>
            patchState(store, state => ({
              selectedResults: state.selectedResults.map(entry => {
                if (entry.id !== id) {
                  return entry;
                }

                return path.length > 0
                  ? {
                      ...entry,
                      children: updateChildTreeAtPath(entry.children, path, resultPrompts)
                    }
                  : { ...entry, enteredResultPrompts: resultPrompts };
              })
            }))
        };
      }
    )
  );
