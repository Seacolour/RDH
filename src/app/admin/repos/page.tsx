import { AdminShell } from "@/components/admin/admin-shell";
import { RepositoryConsole } from "@/components/admin/repository-console";
import {
  getAdminAvailableRepositories,
  getAdminRepositories,
} from "@/lib/admin/queries";

export const dynamic = "force-dynamic";

export default async function AdminRepositoriesPage() {
  const [{ configured, items }, availableRepositoriesResult] = await Promise.all([
    getAdminRepositories(),
    getAdminAvailableRepositories(),
  ]);
  const clientRepositories = items.map((item) => ({
    ...item,
    lastSyncedAt: item.lastSyncedAt?.toISOString() ?? null,
    updatedAt: item.updatedAt.toISOString(),
  }));

  return (
    <AdminShell
      active="repos"
      eyebrow="Admin / Repositories"
      title="仓库接入控制台"
      description="这里先把最关键的两件事做实：把仓库配置写进数据库，以及对已接入仓库执行手动同步。这样你可以先把一条真实业务链路跑通，再继续往自动化和文档展示扩展。"
    >
      {!configured ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-7 text-amber-900">
          `DATABASE_URL` 还没有配置，当前无法读取和写入仓库配置。
        </section>
      ) : (
        <RepositoryConsole
          repositories={clientRepositories}
          availableRepositories={availableRepositoriesResult.items}
          availableRepositoriesConfigured={availableRepositoriesResult.configured}
          availableRepositoriesError={availableRepositoriesResult.error}
        />
      )}
    </AdminShell>
  );
}
