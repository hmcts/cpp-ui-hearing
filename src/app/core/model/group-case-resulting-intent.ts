export const RESULTING_INTENTS = ['GRANT', 'ADJOURN', 'WITHDRAW'] as const;

export type ResultingIntent = (typeof RESULTING_INTENTS)[number];

export const isResultingIntent = (value: unknown): value is ResultingIntent =>
  (RESULTING_INTENTS as readonly unknown[]).includes(value);

export interface GroupCaseResultingIntent {
  groupId: string;
  resultingIntent: ResultingIntent;
}

export interface GroupCaseResultingIntentsResponse {
  groupCases: GroupCaseResultingIntent[];
}
