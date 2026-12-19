import { createApp } from "../server/app.js";
import { createNeonDb, type Db } from "../server/db.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  // Only the code reaches the log, so it has to name the variable.
  if (!value) throw Object.assign(new Error(), { code: `MISSING_${name}` });
  return value;
}

// Created on first use: a missing variable then becomes a logged 500 with
// the usual error format instead of a crash while the function loads.
let connected: Db | undefined;
const db: Db = {
  query: async (sql, params) => {
    connected ??= createNeonDb(requireEnv("DATABASE_URL"));
    return connected.query(sql, params);
  },
};

// Nobody can sign in until phase 2 adds sessions, so only public routes answer.
const app = createApp({ db, authenticate: async () => null });

export { app as GET, app as POST, app as PUT, app as DELETE };
