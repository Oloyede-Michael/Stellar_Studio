import { DatabaseSync } from "node:sqlite";
import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";
import { getAuth } from "../src/lib/auth.ts";

const auth = getAuth();
if (!auth) {
  throw new Error("Configure Better Auth before running migrations. See the frontend README.");
}

const database = auth.options.database;
try {
  const migrations = await getMigrations(auth.options);
  await migrations.runMigrations();
  console.log("The authentication database is ready.");
} finally {
  if (database instanceof Pool) await database.end();
  if (database instanceof DatabaseSync) database.close();
}
