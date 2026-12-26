# Deploying Viggilan (`viggilan.com`)

- **Cloud Run (`viggilan-web`)** → `https://viggilan.com` and `https://www.viggilan.com` (`us-east4`)
- **Cloud Run (`viggilan-api`)** → `https://api.viggilan.com` (`us-east4`)
- **VPS (`viggilan-worker`)** → Always-on Docker container for the 4 BullMQ workers & schedules

Because Cloud Run preserves env vars and secrets across deploys, you set them **once** in Google Cloud Console and the GitHub Actions workflows stay tiny (~45 lines each).

---

## 1. GitHub Repo Secrets (No Variables Needed)

In GitHub → **Settings → Secrets and variables → Actions → Secrets**:

| Secret | Value |
| :--- | :--- |
| `WIF_PROVIDER` | Your Google Cloud Workload Identity Provider resource name |
| `WIF_SERVICE_ACCOUNT` | Your deployer GCP service account email (Cloud Run reads the project ID from this automatically) |
| `VPS_HOST` | Your VPS IP / hostname *(for worker auto-deploy)* |
| `VPS_SSH_KEY` | Private SSH key for your VPS *(for worker auto-deploy)* |
| `VPS_USER` | *(Optional)* SSH user on VPS (default: `root`) |
| `VPS_PORT` | *(Optional)* SSH port on VPS (default: `22`) |
| `VPS_DEPLOY_DIR` | *(Optional)* Folder on VPS (default: `/opt/viggilan`) |

Cloud Run deploys to **`us-east4`** (Northern Virginia — right next to your Ohio DB, and supports free built-in custom domain mapping for `viggilan.com`).

---

## 2. One-Time Cloud Run Env Vars & Domain Setup

After your first `git push origin main` creates `viggilan-api` and `viggilan-web`:

1. **In Cloud Run → `viggilan-api` → Edit & deploy new revision → Variables & Secrets**, add once:
   - `NODE_ENV` = `production`
   - `WEB_URL` = `https://viggilan.com,https://www.viggilan.com`
   - `BETTER_AUTH_URL` = `https://api.viggilan.com`
   - `AUTH_COOKIE_DOMAIN` = `.viggilan.com`
   - `DB_POOL_MAX` = `5`
   - `GITHUB_CLIENT_ID`, `S3_BUCKET_NAME`, `S3_API`, `S3_PUBLIC_DEPLOYMENT_URL`
   - `DODO_PAYMENTS_ENVIRONMENT` = `live_mode` (anything else stays in test mode), `DODO_PRO_PRODUCT_ID`, `DODO_TEAM_PRODUCT_ID` (the live `pdt_...` IDs)
   - **Secrets** (recommended via Secret Manager, or as env vars): `DATABASE_URL`, `REDIS_CONNECTION_URL`, `BETTER_AUTH_SECRET`, `OPENROUTER_API_KEY`, `CREDENTIALS_ENCRYPTION_KEY`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `GITHUB_CLIENT_SECRET`, `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY` (without these the API still starts, but checkout fails and every Dodo webhook gets a 500)
2. **Map domains in Cloud Run → Manage Custom Domains**:
   - `viggilan.com` and `www.viggilan.com` → `viggilan-web`
   - `api.viggilan.com` → `viggilan-api`
   - Add the DNS records Cloud Run displays at your `viggilan.com` registrar.
3. **Update GitHub OAuth App**:
   - Homepage URL: `https://viggilan.com`
   - Callback URL: `https://api.viggilan.com/api/auth/callback/github`
4. **PostgreSQL & Redis notes**:
   - Postgres needs the `pgvector` extension enabled and a **non-superuser** app user (so RLS stays active). Run migrations before first launch with `DATABASE_URL=... pnpm db:migrate`.
   - Redis must be reachable over TCP/TLS (`rediss://...`) by both Cloud Run and your VPS.

---

## 3. One-Time VPS Setup (`@viggilan/worker`)

1. On your VPS (with Docker + Docker Compose installed):
   ```bash
   sudo mkdir -p /opt/viggilan && cd /opt/viggilan

   # If your repo is private, log in to GHCR once with a read:packages GitHub token:
   echo "YOUR_GHCR_READ_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USER --password-stdin
   ```
2. Copy [deploy/vps/docker-compose.yml](deploy/vps/docker-compose.yml) to `/opt/viggilan/docker-compose.yml` and [deploy/vps/.env.worker.example](deploy/vps/.env.worker.example) to `/opt/viggilan/.env.worker` (fill in your values and run `chmod 600 .env.worker`).
3. Start the worker:
   ```bash
   docker compose pull worker && docker compose up -d worker
   ```
4. Run the internal usage cost report anytime on the VPS:
   ```bash
   docker compose exec worker ./node_modules/.bin/tsx src/scripts/usageReport.ts
   ```

---

## 4. Workflows

- [ci.yml](.github/workflows/ci.yml) — tests, typechecks, and web build (runs on PRs and before every deploy).
- [deploy-api.yml](.github/workflows/deploy-api.yml) — deploys `viggilan-api` to Cloud Run (`us-east4`) when API or shared packages change.
- [deploy-web.yml](.github/workflows/deploy-web.yml) — deploys `viggilan-web` to Cloud Run (`us-east4`) when `apps/web` changes.
- [deploy-worker.yml](.github/workflows/deploy-worker.yml) — builds worker image to GHCR and restarts it on your VPS when worker or shared packages change.
