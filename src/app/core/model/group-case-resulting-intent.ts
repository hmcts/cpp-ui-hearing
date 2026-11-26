export type ResultingIntent = 'GRANT' | 'ADJOURN' | 'WITHDRAW';

export interface GroupCaseResultingIntent {
  groupId: string;
  resultingIntent: ResultingIntent;
}

export interface GroupCaseResultingIntentsResponse {
  groupCases: GroupCaseResultingIntent[];
}
