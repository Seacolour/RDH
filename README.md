# MRDH

一个面向私有 GitHub 仓库 `docs/` 目录的内部文档聚合站 MVP。

当前技术栈：

- Next.js 16
- PostgreSQL + Drizzle ORM
- Redis + BullMQ
- GitHub App Webhook

## 本地启动

1. 复制 `.env.example` 为 `.env.local`
2. 填写 PostgreSQL、Redis 和 GitHub App 配置
   - 同时配置 `AUTH_USERNAME`、`AUTH_PASSWORD`、`AUTH_SESSION_SECRET`
3. 生成并推送表结构
4. 启动 Web 和 Worker

```bash
npm install
npm run db:generate
npm run db:push
npm run dev
npm run worker:dev
```

## Docker 生产部署

1. 复制环境变量模板并填写生产配置

```bash
cp .env.production.example .env.production
```

2. 构建并启动（Web + Worker + Redis）

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

如果是首次部署或有表结构变更，请先在能连到生产库的环境执行：

```bash
npm run db:push
```

3. 查看状态与日志

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml logs -f worker
```

4. 停止服务

```bash
docker compose -f docker-compose.prod.yml down
```

说明：

- `web` 容器运行 Next.js 生产服务（端口 `3000`）
- `worker` 容器运行 BullMQ 同步 Worker
- `redis` 容器提供队列存储
- PostgreSQL 建议使用云数据库（通过 `DATABASE_URL` 连接）

## 镜像推送与云端拉取

### 1) 本地手动构建并推送（可选）

```bash
# 登录私有仓库（Docker Hub）
docker login -u <DOCKERHUB_USERNAME>

# 自定义版本号
export VERSION=v0.1.0

# Web
docker build -f Dockerfile -t xuao575/repo-docs-hub-web:${VERSION} .
docker push xuao575/repo-docs-hub-web:${VERSION}

# Worker
docker build -f Dockerfile.worker -t xuao575/repo-docs-hub-worker:${VERSION} .
docker push xuao575/repo-docs-hub-worker:${VERSION}
```

### 2) GitHub Actions 自动 CD（推荐）

已提供工作流：`.github/workflows/release-mrdh.yml`

- 打 tag 触发：`mrdh/v*`（例如 `mrdh/v0.1.0`）
- 或手动触发 `workflow_dispatch`
- 流程会自动执行：构建镜像 -> 推送仓库 -> SSH 上云更新并重启 `mrdh-web/mrdh-worker`
- 需要在仓库 Secrets 中配置：
  - `DOCKERHUB_USERNAME`
  - `DOCKERHUB_TOKEN`
  - `PROD_SSH_HOST`
  - `PROD_SSH_USER`
  - `PROD_SSH_KEY`
  - `PROD_SSH_PASSWORD`（私钥有 passphrase 时必填）
  - `PROD_DEPLOY_PATH`（可选，默认 `/opt/markos/deploy`）

推送产物：

- `xuao575/repo-docs-hub-web:<version>`
- `xuao575/repo-docs-hub-worker:<version>`
- `xuao575/repo-docs-hub-web:latest`
- `xuao575/repo-docs-hub-worker:latest`

### 3) 云端服务器初始化（仅首次）

1. 上传以下文件到服务器部署目录：
   - `docker-compose.cloud.yml`
   - `.env.production`
   - `versions.env`（可由 `versions.env.example` 复制）
2. 登录 Docker Hub 私有仓库：

```bash
docker login -u <DOCKERHUB_USERNAME>
```

3. 启动：

```bash
docker compose \
  --env-file .env.production \
  --env-file versions.env \
  -f docker-compose.cloud.yml \
  pull

docker compose \
  --env-file .env.production \
  --env-file versions.env \
  -f docker-compose.cloud.yml \
  up -d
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
- `POST /api/auth/login`
  - 登录并写入会话 Cookie（统一权限）
- `POST /api/auth/logout`
  - 清除会话 Cookie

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
