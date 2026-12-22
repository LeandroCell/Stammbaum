export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

// Postgres can't store these: the zero character and halves of a character pair.
const UNSTORABLE = /[\0\p{Surrogate}]/u;

export async function readJson(request: Request): Promise<unknown> {
  try {
    return JSON.parse(await request.text(), (key, value: unknown) => {
      if (UNSTORABLE.test(key) || (typeof value === "string" && UNSTORABLE.test(value))) throw new Error();
      return value;
    });
  } catch {
    throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage ist nicht lesbar.");
  }
}
