export const RESULTING_INTENTS = ['GRANT', 'ADJOURN', 'WITHDRAW'] as const;

export type ResultingIntent = (typeof RESULTING_INTENTS)[number];

export interface GroupCaseResultingIntent {
  groupId: string;
  resultingIntent: ResultingIntent;
}

export interface GroupCaseResultingIntentsResponse {
  groupCases: GroupCaseResultingIntent[];
}
