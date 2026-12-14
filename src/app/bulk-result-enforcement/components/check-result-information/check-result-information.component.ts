import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PdkCore, PdkSummaryList } from '@cpp/pdk';

export interface CheckResultInformationRow {
  label: string;
  value: string;
}

export interface CheckResultInformationGroup {
  label: string;
  rows: CheckResultInformationRow[];
}

@Component({
  selector: 'check-result-information',
  templateUrl: './check-result-information.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PdkCore, PdkSummaryList]
})
export class CheckResultInformationComponent {
  groups = input<CheckResultInformationGroup[]>([]);
}
