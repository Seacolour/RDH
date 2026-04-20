import {
  hasDatabaseConfig,
  hasGitHubAppConfig,
  hasRedisConfig,
} from "@/lib/env";
import { pingDatabase } from "@/lib/db/client";
import { pingRedis } from "@/lib/redis";

export const runtime = "nodejs";

type ServiceState = "up" | "down" | "not_configured";

export async function GET() {
  let database: ServiceState = "not_configured";
  let redis: ServiceState = "not_configured";
  const github: ServiceState = hasGitHubAppConfig() ? "up" : "not_configured";

  if (hasDatabaseConfig()) {
    try {
      await pingDatabase();
      database = "up";
    } catch {
      database = "down";
    }
  }

  if (hasRedisConfig()) {
    try {
      await pingRedis();
      redis = "up";
    } catch {
      redis = "down";
    }
  }

  const ok = [database, redis].every((status) => status !== "down");

  return Response.json(
    {
      ok,
      timestamp: new Date().toISOString(),
      services: {
        database,
        github,
        redis,
      },
    },
    {
      status: ok ? 200 : 503,
    },
  );
}
