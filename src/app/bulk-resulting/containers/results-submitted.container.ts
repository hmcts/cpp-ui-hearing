import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import {
  PdkButton,
  PdkCore,
  PdkGrid,
  PdkInsetTextComponent,
  PdkLinkDirective,
  PdkPanelComponent
} from '@cpp/pdk';
import { AppConfigService } from '../../config';
import { BulkResultsSubmittedVM } from '../model';
import { BulkResultingActions, BulkResultingFeatureState, getResultsSubmittedVM } from '../state';
import { BULK_RESULTING_SEARCH_PATH } from '../bulk-resulting.paths';

/**
 * Results submitted (CRA-399): the service has accepted the batch and shares it in the
 * background, so the user can leave or start another bulk result straight away.
 */
@Component({
  selector: 'results-submitted-container',
  templateUrl: './results-submitted.container.html',
  imports: [
    AsyncPipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkLinkDirective,
    PdkInsetTextComponent,
    PdkPanelComponent
  ]
})
export class ResultsSubmittedContainer {
  readonly vm$: Observable<BulkResultsSubmittedVM | null>;
  // the Common Platform home page, as the header and the case access alert use it
  readonly homeUrl: string;

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private router: Router,
    appConfigService: AppConfigService
  ) {
    this.vm$ = this.store.pipe(select(getResultsSubmittedVM));
    this.homeUrl = appConfigService.cppHomeUrl || '/';
  }

  // each label in its own quotes, so a label with a comma still reads as one result:
  // 'A', 'A' and 'B', or 'A', 'B' and 'C'
  quotedLabels(labels: string[]): string {
    const quoted = labels.map(label => `'${label}'`);
    return quoted.length > 1
      ? `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`
      : quoted.join('');
  }

  // the search screen runs the last search again, so the banner counts the cases being shared
  onResultMoreCases(): void {
    this.store.dispatch(BulkResultingActions.resultMoreCases());
    this.router.navigate([BULK_RESULTING_SEARCH_PATH]);
  }
}
