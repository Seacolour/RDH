import {
  extractBranchFromRef,
  githubPushWebhookSchema,
  verifyGitHubWebhookSignature,
} from "@/lib/github/webhook";
import { enqueueRepositorySyncJob } from "@/lib/queue/repository-sync";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const deliveryId = request.headers.get("x-github-delivery");
  const eventName = request.headers.get("x-github-event");
  const signature = request.headers.get("x-hub-signature-256");
  const body = await request.text();

  if (!deliveryId || !eventName) {
    return Response.json(
      { ok: false, error: "Missing GitHub delivery headers." },
      { status: 400 },
    );
  }

  if (!verifyGitHubWebhookSignature(body, signature)) {
    return Response.json(
      { ok: false, error: "Invalid GitHub webhook signature." },
      { status: 401 },
    );
  }

  if (eventName !== "push") {
    return Response.json(
      {
        ok: true,
        deliveryId,
        queued: false,
        reason: `Ignored ${eventName} event.`,
      },
      { status: 202 },
    );
  }

  const json = JSON.parse(body) as unknown;
  const parsed = githubPushWebhookSchema.safeParse(json);

  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "Unsupported push payload shape." },
      { status: 400 },
    );
  }

  if (!parsed.data.installation?.id) {
    return Response.json(
      {
        ok: true,
        deliveryId,
        queued: false,
        reason: "Missing installation id.",
      },
      { status: 202 },
    );
  }

  const [owner = "", name = parsed.data.repository.name] =
    parsed.data.repository.full_name.split("/");
  const job = await enqueueRepositorySyncJob({
    installationId: parsed.data.installation.id,
    githubRepoId: parsed.data.repository.id,
    owner,
    name,
    fullName: parsed.data.repository.full_name,
    ref: parsed.data.ref,
    beforeSha: parsed.data.before,
    afterSha: parsed.data.after,
    trigger: "webhook",
    deliveryId,
    requestId: deliveryId,
  });

  return Response.json(
    {
      ok: true,
      deliveryId,
      queued: true,
      branch: extractBranchFromRef(parsed.data.ref),
      jobId: job.id,
    },
    { status: 202 },
  );
}
