import IORedis from "ioredis";

import { requireServerEnv } from "../env";

export function createBullConnection() {
  const { REDIS_URL } = requireServerEnv(["REDIS_URL"]);

  return new IORedis(REDIS_URL, {
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
  });
}
