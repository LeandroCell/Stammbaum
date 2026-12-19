import { neon } from "@neondatabase/serverless";

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export function createNeonDb(connectionString: string): Db {
  const sql = neon(connectionString);
  return { query: async <T>(text: string, params?: unknown[]) => (await sql.query(text, params)) as T[] };
}
