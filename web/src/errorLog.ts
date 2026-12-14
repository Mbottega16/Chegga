// Chegga Web — what happens when something breaks.
//
// A visitor sees one calm sentence. The detail goes to the console and to a
// short list in this browser (the last 20). Nothing is sent anywhere.
// No imports: errorOverlay.ts loads this before the rest of the app.

export const ERROR_LOG_KEY = "chegga-web:errors";
export const ERROR_LOG_MAX = 20;
export const CALM_MESSAGE = "Something went wrong — reload the page";

/** The dev server, and the VS Code Simple Browser build (`npm run dev:vscode`), which has no dev tools. */
export const SHOW_ERROR_DETAILS = import.meta.env.DEV || import.meta.env.MODE === "vscode";

/** An error whose message was written for the visitor, so it is safe to show. */
export class UserError extends Error {}

export interface ErrorEntry {
  at: string; // ISO time
  kind: string;
  detail: string;
}

type Store = Pick<Storage, "getItem" | "setItem">;

function browserStore(): Store | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // blocked storage: the console still has it
  }
}

export function readErrorLog(store: Store | undefined = browserStore()): ErrorEntry[] {
  try {
    const list = JSON.parse(store?.getItem(ERROR_LOG_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function recordError(kind: string, detail: string, store: Store | undefined = browserStore()): void {
  console.warn(`[chegga] ${kind}: ${detail}`);
  const entry: ErrorEntry = { at: new Date().toISOString(), kind, detail: detail.slice(0, 1000) };
  try {
    store?.setItem(ERROR_LOG_KEY, JSON.stringify([...readErrorLog(store), entry].slice(-ERROR_LOG_MAX)));
  } catch {
    // full storage must not turn one error into two
  }
}

/** The text a status line may print for a caught error. A UserError speaks for
 * itself; anything else is logged, and the visitor gets a plain sentence. */
export function errorText(err: unknown, fallback = CALM_MESSAGE, showDetails = SHOW_ERROR_DETAILS): string {
  if (err instanceof UserError) return err.message;
  const e = err as Partial<Error & { status: number }> | null | undefined;
  const message = e?.message ?? String(err);
  recordError("caught", e?.stack ? `${message}\n${e.stack}` : message);
  if (showDetails) return message;
  if (/^Chess\.com API request failed/.test(message)) {
    return e?.status ? `Chess.com could not be reached (error ${e.status})` : "Chess.com could not be reached";
  }
  if (e?.name === "QuotaExceededError") return "This browser's storage is full";
  if (e?.name === "TypeError" && /fetch|load failed|network/i.test(message)) return "The connection failed. Check it and try again";
  return fallback;
}
