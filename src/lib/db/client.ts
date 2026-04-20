import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { requireServerEnv } from "../env";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

declare global {
  var __repoDocsHubDb: Database | undefined;
  var __repoDocsHubSql: postgres.Sql | undefined;
}

function createDatabase() {
  const { DATABASE_URL } = requireServerEnv(["DATABASE_URL"]);
  const sqlClient = postgres(DATABASE_URL, {
    idle_timeout: 20,
    max: 10,
    prepare: false,
  });

  const db = drizzle(sqlClient, { schema });
  return { db, sqlClient };
}

export function getDb() {
  if (!globalThis.__repoDocsHubDb || !globalThis.__repoDocsHubSql) {
    const { db, sqlClient } = createDatabase();
    globalThis.__repoDocsHubDb = db;
    globalThis.__repoDocsHubSql = sqlClient;
  }

  return globalThis.__repoDocsHubDb;
}

export async function pingDatabase() {
  const db = getDb();
  await db.execute(sql`select 1 as ok`);
  return "up";
}
