import type { Db } from "./db.js";
import { createUser } from "./users.js";

// Exists only in throwaway databases (dev:full and browser tests).
export const testUser = { name: "Test", password: "nur-zum-Testen-123" };

export const createTestUser = (db: Db) => createUser(db, testUser.name, testUser.password);
