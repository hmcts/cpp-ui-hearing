import { AfterViewChecked, Directive, inject, Input } from '@angular/core';
import { PdkCheckboxComponent } from '@cpp/pdk';

/**
 * Shows a pdk checkbox as partly ticked (the native indeterminate state, which assistive
 * technology reads as "mixed"). A click clears the state in the browser, so it is set again
 * after every check while the group is still partly selected.
 */
@Directive({ selector: 'pdk-checkbox[bulkMixed]' })
export class BulkMixedCheckboxDirective implements AfterViewChecked {
  @Input({ required: true }) bulkMixed = false;

  private readonly checkbox = inject(PdkCheckboxComponent);

  ngAfterViewChecked(): void {
    const input = this.checkbox.controlRef()?.nativeElement;
    if (input && input.indeterminate !== this.bulkMixed) {
      input.indeterminate = this.bulkMixed;
    }
  }
}
