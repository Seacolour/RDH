import { readFileSync } from "node:fs";
import { z } from "zod";

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z
    .preprocess(emptyToUndefined, z.string().url().optional())
    .default("http://localhost:3000"),
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  REDIS_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  GITHUB_APP_ID: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().optional(),
  ),
  GITHUB_APP_PRIVATE_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  GITHUB_APP_PRIVATE_KEY_PATH: z.preprocess(
    emptyToUndefined,
    z.string().optional(),
  ),
  GITHUB_WEBHOOK_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  GITHUB_DEFAULT_OWNER: z.preprocess(emptyToUndefined, z.string().optional()),
  AUTH_USERNAME: z.preprocess(emptyToUndefined, z.string().optional()),
  AUTH_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),
  AUTH_SESSION_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  cachedEnv = serverEnvSchema.parse(process.env);
  return cachedEnv;
}

export function requireServerEnv<K extends keyof ServerEnv>(
  keys: readonly K[],
): ServerEnv & { [P in K]-?: NonNullable<ServerEnv[P]> } {
  const env = getServerEnv();
  const missing = keys.filter((key) => {
    const value = env[key];
    return value === undefined || value === null || value === "";
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }

  return env as ServerEnv & { [P in K]-?: NonNullable<ServerEnv[P]> };
}

export function resolveGitHubPrivateKey(env = getServerEnv()) {
  if (env.GITHUB_APP_PRIVATE_KEY) {
    return env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n");
  }

  if (env.GITHUB_APP_PRIVATE_KEY_PATH) {
    return readFileSync(env.GITHUB_APP_PRIVATE_KEY_PATH, "utf8");
  }

  return undefined;
}

export function hasDatabaseConfig(env = getServerEnv()) {
  return Boolean(env.DATABASE_URL);
}

export function hasRedisConfig(env = getServerEnv()) {
  return Boolean(env.REDIS_URL);
}

export function hasGitHubAppConfig(env = getServerEnv()) {
  return Boolean(
    env.GITHUB_APP_ID &&
      env.GITHUB_WEBHOOK_SECRET &&
      (env.GITHUB_APP_PRIVATE_KEY || env.GITHUB_APP_PRIVATE_KEY_PATH),
  );
}

export function hasAuthConfig(env = getServerEnv()) {
  return Boolean(env.AUTH_USERNAME && env.AUTH_PASSWORD && env.AUTH_SESSION_SECRET);
}
