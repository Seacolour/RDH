import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { requireServerEnv } from "../env";

export const githubPushWebhookSchema = z.object({
  ref: z.string().min(1),
  before: z.string(),
  after: z.string(),
  installation: z
    .object({
      id: z.number().int().positive(),
    })
    .optional(),
  repository: z.object({
    id: z.number().int().positive(),
    name: z.string().min(1),
    full_name: z.string().min(1),
    default_branch: z.string().optional(),
  }),
});

export function extractBranchFromRef(ref: string) {
  return ref.replace(/^refs\/heads\//, "");
}

export function verifyGitHubWebhookSignature(
  payload: string,
  signatureHeader: string | null,
) {
  if (!signatureHeader?.startsWith("sha256=")) {
    return false;
  }

  const { GITHUB_WEBHOOK_SECRET } = requireServerEnv(["GITHUB_WEBHOOK_SECRET"]);
  const expectedSignature = `sha256=${createHmac("sha256", GITHUB_WEBHOOK_SECRET)
    .update(payload)
    .digest("hex")}`;

  const actualBuffer = Buffer.from(signatureHeader, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}
