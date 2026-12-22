import type { Db } from "./db.js";
import { HttpError, json } from "./http.js";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
// Vercel's own limit for a whole request.
const MAX_REQUEST_BYTES = 4_500_000;

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export async function storeFile(db: Db, request: Request): Promise<Response> {
  if (Number(request.headers.get("Content-Length")) > MAX_REQUEST_BYTES) throw tooLarge();
  const form = await request.formData().catch(() => {
    throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage ist nicht lesbar.");
  });
  const [data, thumb] = await Promise.all([readPart(form, "file"), readPart(form, "thumb")]);
  const type = data && typeOf(data);
  if (!data || (type === "image/jpeg" && !thumb)) {
    throw new HttpError(400, "INVALID_REQUEST", "In der Anfrage fehlt die Datei.");
  }
  if (data.length + (thumb?.length ?? 0) > MAX_FILE_BYTES) throw tooLarge();
  if (!type || (thumb && (type !== "image/jpeg" || typeOf(thumb) !== "image/jpeg"))) {
    throw new HttpError(415, "WRONG_FILE_TYPE", "Nur Fotos und PDF-Dateien sind möglich.");
  }
  // Text, because Neon sends raw bytes as hex and so at twice their size.
  const [{ id }] = await db.query<{ id: string }>(
    `INSERT INTO files (type, data, thumb)
     VALUES ($1, decode($2, 'base64'), decode($3, 'base64')) RETURNING id`,
    [type, data.toString("base64"), thumb?.toString("base64") ?? null]
  );
  return json(201, { url: `/api/files/${id}` });
}

export async function sendFile(db: Db, request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const id = pathname.split("/").pop()!;
  const column = searchParams.get("size") === "thumb" ? "thumb" : "data";
  const [file] = ID.test(id)
    ? await db.query<{ type: string; content: string | null }>(
        `SELECT type, encode(${column}, 'base64') AS content FROM files WHERE id = $1`,
        [id]
      )
    : [];
  if (!file?.content) throw new HttpError(404, "NOT_FOUND", "Diese Datei gibt es nicht.");
  const headers: Record<string, string> = {
    "Content-Type": file.type,
    "X-Content-Type-Options": "nosniff",
    // Files never change. "private" keeps them out of shared caches.
    "Cache-Control": "private, max-age=31536000, immutable",
  };
  // A PDF can contain scripts, so it never opens as a page of this site.
  if (file.type === "application/pdf") headers["Content-Disposition"] = "attachment";
  return new Response(Buffer.from(file.content, "base64"), { headers });
}

// A file is uploaded before the person it belongs to is saved. A form can stay
// open for as long as a session lasts, 30 days.
const UNSAVED_DAYS = 30;

// Searches the whole text, so that neither a new kind of entry nor a link with
// the whole address can be missed. Every piece after the first starts with an
// id. A regular expression takes six times as long.
export const FILE_IDS_IN_TREE = `left(unnest((string_to_array(tree::text, '/api/files/'))[2:]), 36)`;

// Deletes files that neither the tree nor an earlier state refers to. One
// statement, so a link moving from the one to the other is always seen.
// Released files were saved once and then deleted on purpose, so they don't wait.
export async function removeUnusedFiles(db: Db): Promise<void> {
  await db.query(
    `DELETE FROM files
     WHERE (is_released OR uploaded_at < now() - make_interval(days => $1))
       AND id::text NOT IN (
         SELECT ${FILE_IDS_IN_TREE} FROM (SELECT tree FROM tree_state UNION ALL SELECT tree FROM tree_snapshots) AS kept
       )`,
    [UNSAVED_DAYS]
  );
}

async function readPart(form: FormData, name: string): Promise<Buffer | undefined> {
  const part = form.get(name);
  return part instanceof Blob ? Buffer.from(await part.arrayBuffer()) : undefined;
}

// Decided by the content: name and type in the request can claim anything.
function typeOf(bytes: Buffer): "image/jpeg" | "application/pdf" | undefined {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
}

function tooLarge(): HttpError {
  return new HttpError(413, "FILE_TOO_LARGE", "Die Datei ist zu groß. Möglich sind höchstens 4 MB.");
}
