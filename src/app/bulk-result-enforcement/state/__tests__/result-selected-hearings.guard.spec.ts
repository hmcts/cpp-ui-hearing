import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AppConfigService } from '../../../config';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { resultSelectedHearingsGuard } from '../result-selected-hearings.guard';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

describe('resultSelectedHearingsGuard', () => {
  let store: InstanceType<typeof BulkResultEnforcementStore>;

  let getBusinessTypes: jest.Mock;
  let parseUrl: jest.Mock;

  const parsedUrlTree = {} as UrlTree;

  beforeEach(() => {
    getBusinessTypes = jest.fn();
    parseUrl = jest.fn().mockReturnValue(parsedUrlTree);

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getBusinessTypes }
        },
        {
          provide: Router,
          useValue: { parseUrl }
        },
        { provide: AppConfigService, useValue: { bulkResultEnforcementMaxSelection: 100 } },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(BulkResultEnforcementStore);
  });

  const runGuard = (url: string) =>
    TestBed.runInInjectionContext(() =>
      resultSelectedHearingsGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
    );

  it('should allow activation when hearings are selected', () => {
    store.setHearingsSelection(['hearing-1'], true);

    const result = runGuard('/hearing/bulk-result-enforcement/result-selected-hearings');

    expect(result).toBe(true);
    expect(parseUrl).not.toHaveBeenCalled();
  });

  it('should redirect to the search page when no hearings are selected', () => {
    const result = runGuard('/hearing/bulk-result-enforcement/result-selected-hearings');

    expect(parseUrl).toHaveBeenCalledWith('/hearing/bulk-result-enforcement');
    expect(result).toBe(parsedUrlTree);
  });

  it('should strip query params and fragments when computing the search page path', () => {
    runGuard('/hearing/bulk-result-enforcement/result-selected-hearings?page=2#top');

    expect(parseUrl).toHaveBeenCalledWith('/hearing/bulk-result-enforcement');
  });
});
