import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { PdkCore, PdkGrid, PdkPanelComponent } from '@cpp/pdk';
import { BatchSubmitted } from '../model';
import { BulkResultingFeatureState, getBatchSubmitted } from '../state';

// Results submitted (CRA-399): the service has accepted the batch and shares it in the background
@Component({
  selector: 'results-submitted-container',
  templateUrl: './results-submitted.container.html',
  imports: [AsyncPipe, PdkGrid, PdkCore, PdkPanelComponent]
})
export class ResultsSubmittedContainer {
  readonly batchSubmitted$: Observable<BatchSubmitted | null>;

  constructor(store: Store<BulkResultingFeatureState>) {
    this.batchSubmitted$ = store.pipe(select(getBatchSubmitted));
  }
}
