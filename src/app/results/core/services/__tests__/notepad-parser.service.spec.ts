import { CppHttp } from '@cpp/core';
import { of } from 'rxjs';
import { RemoteUnresolvedParsedResult } from '../../../results.interfaces';
import { NotepadParserService } from '../notepad-parser.service';

function buildRemoteUnresolvedResult(
  originalText: string,
  orderedDate: string
): RemoteUnresolvedParsedResult {
  return { orderedDate, originalText, parts: [] };
}

describe('NotepadParserService', () => {
  let service: NotepadParserService;
  let query: jest.Mock;

  beforeEach(() => {
    query = jest.fn().mockReturnValue(of(buildRemoteUnresolvedResult('TEXT', '2024-08-13')));
    service = new NotepadParserService({ query } as unknown as CppHttp);
  });

  it('should reuse the cached lookup for the same text, date and jurisdiction', () => {
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' }, 'MAGISTRATES')
      .subscribe();
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' }, 'MAGISTRATES')
      .subscribe();

    expect(query).toHaveBeenCalledTimes(1);
  });

  it('should not reuse a cached lookup across different jurisdictions', () => {
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' }, 'MAGISTRATES')
      .subscribe();
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' }, 'CROWN')
      .subscribe();

    expect(query).toHaveBeenCalledTimes(2);
  });

  it('should not reuse a cached lookup between a call with no jurisdiction and one with a jurisdiction', () => {
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' })
      .subscribe();
    service
      .fetchParsedResultDefinition({ orderedDate: '2024-08-13', shortCode: 'TEXT' }, 'MAGISTRATES')
      .subscribe();

    expect(query).toHaveBeenCalledTimes(2);
  });
});
