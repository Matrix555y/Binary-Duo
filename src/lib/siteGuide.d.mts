export const guide: Record<string, string>;
export function topicOf(text: string): string | undefined;
export function asksForHelp(text: string): boolean;
export function canDiscuss(text: string, context?: boolean, named?: boolean): boolean;
