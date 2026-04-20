import Redis from "ioredis";

import { requireServerEnv } from "./env";

declare global {
  var __repoDocsHubRedis: Redis | undefined;
}

export function getRedis() {
  if (!globalThis.__repoDocsHubRedis) {
    const { REDIS_URL } = requireServerEnv(["REDIS_URL"]);

    globalThis.__repoDocsHubRedis = new Redis(REDIS_URL, {
      enableAutoPipelining: true,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
  }

  return globalThis.__repoDocsHubRedis;
}

export async function pingRedis() {
  const redis = getRedis();

  if (redis.status === "wait") {
    await redis.connect();
  }

  await redis.ping();
  return "up";
}
