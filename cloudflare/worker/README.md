# St. Prosper College of Health Sciences CMS API

Cloudflare Worker API for the St. Prosper College public website and administrator dashboard.

## Resources
- Worker: `prosper-shs-api`
- D1: `prosper-shs-cms`
- R2 Standard: `prosper-shs-media`
- Maximum image size: **4 MiB (4,194,304 bytes)** per upload.
- Accepted image formats: JPEG, PNG and WebP. SVG is deliberately rejected to avoid active-content uploads.

## Required secrets
Set these in the Worker settings (never commit them):
- `BOOTSTRAP_TOKEN`: one-time strong random token for first administrator creation. Remove it immediately after setup.

## Deploy
From this directory run `npx wrangler d1 migrations apply prosper-shs-cms --remote` then `npx wrangler deploy`. The deployment must have the D1 and R2 bindings shown in wrangler.toml.

## First administrator
POST `/api/auth/setup` with header `X-Setup-Token: <BOOTSTRAP_TOKEN>` and JSON `{ "username": "admin", "password": "a-long-unique-password" }`. The password must be at least 12 characters. Remove BOOTSTRAP_TOKEN from Worker secrets after setup.

## API
- GET `/api/health`
- GET `/api/public/content`
- POST `/api/auth/setup` (one time)
- POST `/api/auth/login`
- POST `/api/auth/logout`
- GET/POST `/api/admin/content` (Bearer session)
- DELETE `/api/admin/content/:id`
- POST `/api/admin/media` (raw image body; Content-Type must match file)
- GET `/api/media/:key`

Sessions expire after 8 hours. Login attempts are limited per source IP. The Worker only accepts the GitHub Pages origin by default. Review and update ALLOWED_ORIGINS if the website domain changes.

## Free-tier safeguards
No paid Cloudflare products are provisioned by this project. Keep the R2 bucket on Standard storage. This application rejects uploads above 4 MiB and restricts file formats. Cloudflare quotas and billing controls must still be monitored in the account dashboard; this code cannot guarantee that account-wide usage never incurs charges.
