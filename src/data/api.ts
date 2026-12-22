export class NotSignedInError extends Error {}

// Generous, because a slow phone may need long for a large tree.
const TIMEOUT_MS = 60_000;
const UPLOAD_TIMEOUT_MS = 180_000;

export async function callApi(method: string, path: string, body?: unknown): Promise<Response> {
  const isUpload = body instanceof FormData;
  const init: RequestInit = { method, signal: AbortSignal.timeout(isUpload ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS) };
  if (isUpload) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  return fetch(path, init).catch(() => {
    throw new Error("Der Server ist nicht erreichbar.");
  });
}

// Every error response carries a German message meant for the user.
export async function toError(res: Response): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  const message = body?.error?.message ?? `Serverfehler (${res.status}).`;
  const isWrongPassword = body?.error?.code === "WRONG_CREDENTIALS";
  return res.status === 401 && !isWrongPassword ? new NotSignedInError(message) : new Error(message);
}
