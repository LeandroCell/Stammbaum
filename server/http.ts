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

export async function readJson(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    // Postgres can't store this character.
    if (text.includes("\\u0000")) throw new Error();
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage ist nicht lesbar.");
  }
}
