import { callApi } from "./api";

export type ErrorReporter = (error: unknown) => void;

// Where in the built code it happened. The rest of the stack isn't needed.
export function placeOf(error: Error): string | undefined {
  return error.stack?.match(/index-[\w-]{8}\.js:\d+:\d+/)?.[0];
}

// More would tell nothing new, and a loop could flood the server.
const MAX_REPORTS = 5;

// Tells the server the kind of an error and its place in the code, but never
// the message, which can quote the family's data (server/errorLog.ts).
export function createErrorReporter(): ErrorReporter {
  const sent = new Set<string>();
  return (error) => {
    if (!(error instanceof Error)) return;
    const report = { name: error.name, place: placeOf(error) };
    const key = JSON.stringify(report);
    if (sent.has(key) || sent.size >= MAX_REPORTS) return;
    sent.add(key);
    callApi("POST", "/api/errors", report).catch(() => {});
  };
}
