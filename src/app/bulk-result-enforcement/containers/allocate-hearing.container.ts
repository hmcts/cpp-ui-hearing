import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import {
  getHearingTypes,
  getOrganisationUnits,
  getRotaBusinessTypes,
  HearingType
} from '@cpp/reference-data';
import { PdkBackLink, PdkCore, PdkGrid, PdkInsetTextComponent } from '@cpp/pdk';
import {
  ALLOCATION_FORM_CONFIGS,
  AllocationsFormConfig,
  HearingSlotAllocation,
  MagistratesSchedulingFiltersComponent,
  MagistratesSchedulingSlotsComponent,
  SchedulingFilters,
  SchedulingSlotAllocationSubmit,
  SearchHearingSlotsParams
} from '@cpp/scheduling';
import { AppState, getCPPDate } from '../../core';
import {
  createDraftResultPromptsFromValueMap,
  createNameAddressResultPromptForCourtCentre,
  isNameAddressPromptChoice
} from '../../results/core/helpers';
import { getDurationValueFromMinutes } from '../../results/core/prompt-choices';
import { DraftResultPrompt, PromptChoice } from '../../results/results.interfaces';
import { AllocateHearingTarget, BulkResultEnforcementStore } from '../state';

@Component({
  selector: 'allocate-hearing-container',
  templateUrl: './allocate-hearing.container.html',
  imports: [
    PdkCore,
    PdkGrid,
    PdkBackLink,
    PdkInsetTextComponent,
    MagistratesSchedulingFiltersComponent,
    MagistratesSchedulingSlotsComponent
  ]
})
export class AllocateHearingContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  // Reference data (organisation units, rota business types) lives in the
  // app's classic @ngrx/store, separate from this feature's own signalStore.
  private readonly globalStore = inject(Store<AppState>);
  readonly store = inject(BulkResultEnforcementStore);
  private readonly allocationFormConfigs = inject(ALLOCATION_FORM_CONFIGS);

  readonly organisationUnits = this.globalStore.selectSignal(getOrganisationUnits);
  readonly rotaBusinessTypes = this.globalStore.selectSignal(getRotaBusinessTypes);
  private readonly hearingTypesSignal = this.globalStore.selectSignal(getHearingTypes);
  readonly hearingTypes = computed<HearingType[]>(() => this.hearingTypesSignal() ?? []);
  readonly allocationFormConfig: AllocationsFormConfig =
    this.allocationFormConfigs['showHearingType'];
  // There's no existing hearing here to default from (unlike the manage-hearing
  // allocation flow, which seeds this from the hearing's own current type) -
  // "First hearing" is the sensible default for a brand-new next hearing.
  readonly defaultHearingType = computed<HearingType | undefined>(() =>
    this.hearingTypes().find(type => type.hearingDescription === 'First hearing')
  );

  readonly defaultValues = computed<Partial<SchedulingFilters>>(() => ({
    organisationUnit: this.store.selectedCourtCentre() ?? undefined,
    sessionStartDate: getCPPDate().format(getCPPDate().getCurrentDate())
  }));

  onSearch(filters: SchedulingFilters): void {
    this.store.searchHearingSlots(this.toSearchParams(filters, 1));
  }

  onPageChange(pageNumber: number): void {
    const filters = this.store.filters();
    if (filters) {
      this.store.searchHearingSlots({ ...filters, pageNumber });
    }
  }

  onHearingSlotAllocations({
    hearingSlotAllocations,
    hearingType
  }: SchedulingSlotAllocationSubmit): void {
    const target = this.store.pendingTarget();
    const allocation = hearingSlotAllocations[0];
    const promptChoices = target && this.findPromptChoices(target);

    if (target && allocation && promptChoices) {
      this.store.setResultPrompts(
        target.id,
        this.buildHearingResultPrompts(promptChoices, allocation, hearingType),
        target.path
      );
    }

    // Booking/reserving the slot server-side is a separate, later step - this
    // only records the chosen slot's details against the result.
    this.store.setPendingAllocateHearingTarget(null);
    this.router.navigate(['..', 'result-selected-hearings'], { relativeTo: this.route });
  }

  onBack(): void {
    this.router.navigate(['..', 'court-selection'], { relativeTo: this.route });
  }

  private toSearchParams(filters: SchedulingFilters, pageNumber: number): SearchHearingSlotsParams {
    const { organisationUnit, hearingType: _hearingType, ...rest } = filters;
    return {
      ...rest,
      ouCode: organisationUnit?.oucode,
      pageNumber,
      pageSize: this.store.hearingSlotsPageSize(),
      jurisdiction: 'MAGISTRATES',
      // The one allocated session is shared across every selected case, so
      // it must have at least this many free slots, or a booking for a large
      // batch could silently short-change some cases.
      slots: this.store.selectedHearingIds().length
    };
  }

  private findPromptChoices({ id, path }: AllocateHearingTarget): PromptChoice[] | undefined {
    const entry = this.store.resolvedResultEntries().find(result => result.id === id);
    if (!entry) {
      return undefined;
    }
    if (path.length === 0) {
      return entry.promptChoices;
    }
    return entry.children.find(child => child.path.join('>') === path.join('>'))?.promptChoices;
  }

  private buildHearingResultPrompts(
    promptChoices: PromptChoice[],
    { hearingSlot, hearingSlotTime, duration }: HearingSlotAllocation,
    hearingType: HearingType | undefined
  ): DraftResultPrompt[] {
    const rotaBusinessType = this.rotaBusinessTypes().find(
      type => type.typeCode === hearingSlot.businessType
    );
    const resultPrompts = createDraftResultPromptsFromValueMap(promptChoices, {
      HDATE: hearingSlot.sessionDate,
      timeOfHearing: getCPPDate().format(hearingSlotTime, 'HH:mm'),
      HCROOM: hearingSlot.courtRoomName,
      HTYPE: hearingType?.hearingDescription ?? hearingSlot.hearingType,
      HEST: getDurationValueFromMinutes(
        rotaBusinessType?.duration
          ? duration ?? (hearingSlot.courtSession === 'AD' ? 360 : 180)
          : hearingType?.defaultDurationMin || 20
      )
    });

    const nameAddressChoice = promptChoices.find(isNameAddressPromptChoice);
    const courtCentre = this.organisationUnits()?.find(ou => ou.oucode === hearingSlot.ouCode);

    return nameAddressChoice && courtCentre
      ? [
          ...resultPrompts,
          createNameAddressResultPromptForCourtCentre(nameAddressChoice, courtCentre)
        ]
      : resultPrompts;
  }
}
