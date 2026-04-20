# Repo Docs Hub

一个面向私有 GitHub 仓库 `docs/` 目录的内部文档聚合站 MVP。

当前技术栈：

- Next.js 16
- PostgreSQL + Drizzle ORM
- Redis + BullMQ
- GitHub App Webhook

## 本地启动

1. 复制 `.env.example` 为 `.env.local`
2. 填写 PostgreSQL、Redis 和 GitHub App 配置
3. 生成并推送表结构
4. 启动 Web 和 Worker

```bash
npm install
npm run db:generate
npm run db:push
npm run dev
npm run worker:dev
```

## 现有能力

- `GET /api/health`
  - 检查 PostgreSQL、Redis、GitHub App 配置状态
- `POST /api/github/webhook`
  - 接收 GitHub `push` 事件并写入 BullMQ 队列
- `GET /api/admin/repos`
  - 读取已接入仓库
- `POST /api/admin/repos`
  - 写入或更新仓库配置

## 目录结构

```text
src/
  app/
    admin/repos/
    api/
  lib/
    db/
    github/
    markdown/
    queue/
    repositories/
    sync/
  workers/
```

## 下一步建议

1. 先把 Drizzle migration 真正落库
2. 实现 Worker 里的 `docs/` 树扫描与 Markdown 入库
3. 做仓库管理页的可操作表单与同步日志
4. 开始补文档浏览和全文搜索
