import { createHmac, timingSafeEqual } from "node:crypto";

import { getServerEnv } from "../env";

export const AUTH_SESSION_COOKIE = "repo_docs_hub_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type SessionPayload = {
  username: string;
  expiresAt: number;
};

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payloadBase64: string, secret: string) {
  return createHmac("sha256", secret).update(payloadBase64).digest("base64url");
}

export function createSignedSession(username: string) {
  const env = getServerEnv();
  if (!env.AUTH_SESSION_SECRET) {
    throw new Error("Missing AUTH_SESSION_SECRET.");
  }

  const payload: SessionPayload = {
    username,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  const payloadBase64 = encodeBase64Url(JSON.stringify(payload));
  const signature = signPayload(payloadBase64, env.AUTH_SESSION_SECRET);
  return `${payloadBase64}.${signature}`;
}

export function verifySignedSession(token: string | undefined | null) {
  if (!token) {
    return null;
  }

  const env = getServerEnv();
  if (!env.AUTH_SESSION_SECRET) {
    return null;
  }

  const [payloadBase64, signature] = token.split(".");
  if (!payloadBase64 || !signature) {
    return null;
  }

  const expectedSignature = signPayload(payloadBase64, env.AUTH_SESSION_SECRET);
  const signatureBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(decodeBase64Url(payloadBase64)) as SessionPayload;
    if (
      typeof payload.username !== "string" ||
      typeof payload.expiresAt !== "number" ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function getSessionMaxAgeSeconds() {
  return Math.floor(SESSION_TTL_MS / 1000);
}
