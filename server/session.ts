import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./db.js";
import { HttpError } from "./http.js";
import { normalizeName, type User, verifyPassword } from "./users.js";

const SESSION_DAYS = 30;
const WINDOW = "15 minutes";
const MAX_PER_NAME_AND_NETWORK = 5;
const MAX_PER_NETWORK = 20;

export interface Session {
  user: User;
  tokenHash: string;
}

// `isSecure` is false only on the local http server: Safari drops Secure
// cookies there.
export function createSessions(db: Db, isSecure: boolean) {
  const cookieName = isSecure ? "__Host-session" : "session";
  const cookie = (value: string, maxAge: number) =>
    `${cookieName}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${isSecure ? "; Secure" : ""}`;

  return {
    clearedCookie: cookie("", 0),

    async find(request: Request): Promise<Session | null> {
      const token = readCookie(request, cookieName);
      if (!token) return null;
      const tokenHash = hashToken(token);
      const [user] = await db.query<User>(
        `SELECT users.id, users.name, users.access_version AS "accessVersion"
         FROM sessions JOIN users ON users.id = user_id AND users.access_version = sessions.access_version
         WHERE token_hash = $1 AND expires_at > now() AND NOT is_locked`,
        [tokenHash]
      );
      return user ? { user, tokenHash } : null;
    },

    async open(user: User): Promise<string> {
      const token = randomBytes(32).toString("base64url");
      await db.query("DELETE FROM sessions WHERE expires_at <= now()");
      await db.query(
        `INSERT INTO sessions (token_hash, user_id, access_version, expires_at)
         VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
        [hashToken(token), user.id, user.accessVersion, SESSION_DAYS]
      );
      return cookie(token, SESSION_DAYS * 24 * 60 * 60);
    },

    async close({ tokenHash }: Session): Promise<void> {
      await db.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
    },
  };
}

// Verifies a password while limiting guesses. Counted per name AND network:
// a limit on the name alone would let strangers lock the owner out.
export async function verifyWithLimit(
  db: Db,
  request: Request,
  name: string,
  password: string
): Promise<User | null> {
  const key = normalizeName(name);
  const network = networkOf(request);
  await db.query(`DELETE FROM login_attempts WHERE attempted_at <= now() - interval '${WINDOW}'`);

  // Recorded before checking the password, so simultaneous guesses count
  // each other: whoever is recorded sixth sees at least six.
  const [attempt] = await db.query<{ id: string }>(
    "INSERT INTO login_attempts (name, network) VALUES ($1, $2) RETURNING id",
    [key, network]
  );
  const [count] = await db.query<{ same_name: number; all_names: number }>(
    `SELECT count(*) FILTER (WHERE name = $1)::int AS same_name, count(*)::int AS all_names
     FROM login_attempts WHERE network = $2`,
    [key, network]
  );
  if (count.same_name > MAX_PER_NAME_AND_NETWORK || count.all_names > MAX_PER_NETWORK) {
    // Not a guess, so it must not extend the wait.
    await db.query("DELETE FROM login_attempts WHERE id = $1", [attempt.id]);
    throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.");
  }

  const user = await verifyPassword(db, name, password);
  if (user) await db.query("DELETE FROM login_attempts WHERE name = $1 AND network = $2", [key, network]);
  return user;
}

// Vercel sets X-Forwarded-For itself and discards what the client sent. One
// IPv6 customer owns a whole /64, so only that part identifies them.
function networkOf(request: Request): string {
  const address = request.headers.get("X-Forwarded-For")?.split(",")[0].trim() ?? "unknown";
  if (!address.includes(":") || address.includes(".")) return address;
  const [head, tail] = address.split("::");
  const left = head.split(":").filter(Boolean);
  const right = (tail ?? "").split(":").filter(Boolean);
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(request: Request, name: string): string | undefined {
  const pairs = (request.headers.get("Cookie") ?? "").split(";").map((pair) => pair.trim());
  return pairs.find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
}
