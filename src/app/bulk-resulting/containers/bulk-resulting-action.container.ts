import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PdkCore, PdkForm, PdkGrid, PdkSelectComponent, SelectOption } from '@cpp/pdk';
import { ResultPromptsFormComponent } from '../../results/enter-results/result-prompts-form/result-prompts-form.component';
import { ParsedResult } from '../../results/results.interfaces';
import { BulkResultingActionCode } from '../model';
import {
  BulkResultingActions,
  BulkResultingFeatureState,
  getParsedActionResult,
  getParsedActionPrompts,
  getParseActionError,
  ParsedActionPrompts
} from '../state';

@Component({
  selector: 'bulk-resulting-action-container',
  templateUrl: './bulk-resulting-action.container.html',
  imports: [
    AsyncPipe,
    FormsModule,
    PdkCore,
    PdkGrid,
    PdkForm,
    PdkSelectComponent,
    ResultPromptsFormComponent
  ]
})
export class BulkResultingActionContainer {
  selectedAction: BulkResultingActionCode | null = null;

  readonly parsedResult$: Observable<ParsedResult | null>;
  readonly resolvedResultLabel$: Observable<string | null>;
  readonly parsedActionPrompts$: Observable<ParsedActionPrompts>;
  readonly parseActionError$: Observable<string | null>;

  readonly actionOptions: SelectOption<BulkResultingActionCode>[] = [
    { value: 'NBWT', label: 'NBWT' },
    { value: 'BWTU', label: 'BWTU' },
    { value: 'AEC', label: 'AEC' },
    { value: 'WDRN', label: 'WDRN' }
  ];

  constructor(private store: Store<BulkResultingFeatureState>) {
    this.parsedResult$ = this.store.pipe(select(getParsedActionResult));
    this.resolvedResultLabel$ = this.parsedResult$.pipe(
      map(parsedResult =>
        parsedResult && 'resultDefinitionId' in parsedResult ? parsedResult.label : null
      )
    );
    this.parsedActionPrompts$ = this.store.pipe(select(getParsedActionPrompts));
    this.parseActionError$ = this.store.pipe(select(getParseActionError));
  }

  onActionChange(actionCode: BulkResultingActionCode): void {
    this.selectedAction = actionCode;
    this.store.dispatch(BulkResultingActions.parseActionCode({ actionCode }));
  }
}
